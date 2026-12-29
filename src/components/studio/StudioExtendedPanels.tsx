import React, { useMemo, useRef, useState } from 'react';
import {
  CmAttributeIcon,
  CmCheckIcon,
  CmChevronDownIcon,
  CmCivil3DEngineeringIcon,
  CmDimStyleIcon,
  CmDrawingSettingsIcon,
  CmDynamicBlockIcon,
  CmEyeIcon,
  CmEyeOffIcon,
  CmGroupsIcon,
  CmHatchIcon,
  CmPlotIcon,
  CmPlusIcon,
  CmPointStyleIcon,
  CmRefreshIcon,
  CmSearchIcon,
  CmTextStyleIcon,
  CmTrashIcon,
  CmXrefsIcon,
} from './StudioIcons';
import type { StudioPanelContextProps } from './StudioDockPanels';
import { createId } from '../../engine/math';
import type {
  AngleBaseDirection,
  AngularUnitFormat,
  AttDefEntity,
  BlockRefEntity,
  CadEntity,
  Civil3DWorldSettings,
  CivilSurfaceStyleId,
  CogoPointEntry,
  DimensionArrowStyle,
  DimensionEntity,
  DimensionFitMode,
  DimensionStyle,
  DimensionToleranceMode,
  DrawingDocument,
  DynamicBlockParameter,
  EntityGroup,
  ExternalReference,
  HatchEntity,
  HatchGradientType,
  HatchPatternName,
  HorizontalAlignmentData,
  LayoutTab,
  LinearUnitFormat,
  OSnapMode,
  PageSetup,
  PaperSizeName,
  PlotQuality,
  PlotStyleTableId,
  Point2D,
  TableEntity,
  TextEntity,
  TextStyle,
  UnitName,
} from '../../engine/types';
import { POINT_STYLE_MODES } from '../../engine/formatTools';
import {
  GRADIENT_PRESET_CATALOG,
  HATCH_PATTERN_CATALOG,
  renderHatchSwatchSvgPath,
} from '../../engine/hatchPatterns';
import {
  buildSheetIndexTableEntity,
  evaluatePaperSheetFields,
  refreshSheetTitleBlockLabels,
  syncSheetIndexTables,
} from '../../engine/sheetSet';
import {
  buildETransmitPackageCompressed,
  importETransmitPackageAuto,
  previewETransmitPackage,
} from '../../engine/etransmit';
import {
  PAPER_DIMENSIONS_MM,
  PAPER_SIZE_OPTIONS,
  PLOT_SCALE_PRESETS,
  PLOT_STYLE_TABLE_OPTIONS,
  generateMultiLayoutVectorPdf,
  generateVectorPdf,
} from '../../engine/pdfPrint';
import {
  deleteGlobalPlotStylePreset,
  getRegisteredCustomFonts,
  loadGlobalPlotStyleLibrary,
  parseBinaryPlotStyleBuffer,
  registerCustomFontAlias,
  registerUploadedCadFont,
  removeCustomFontAlias,
  saveGlobalPlotStylePreset,
} from '../../engine/dwgNativeSupport';
import { importFromDwgAsync } from '../../engine/dwg';
import { importFromDxf } from '../../engine/dxf';
import { generateBatchPlotBookHtml } from '../../engine/batchPlotBook';
import {
  buildDelaunayTin,
  computeCurveDataTable,
  computeElevationBands,
  createDefaultDesignProfile,
  createDefaultPipeNetwork,
  createSampleFeatureLine,
  createSampleLineGroupEntry,
  createSampleParcel,
  exportCivilGeoJson,
  exportLandXml,
} from '../../engine/civil3dEngineering';

/* ── Shared compact UI helpers ───────────────────────────────────────────── */

const PanelSection: React.FC<{
  title: string;
  badge?: string | number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, badge, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-7 px-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] transition-colors"
      >
        <span className="truncate">{title}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {badge !== undefined && (
            <span className="font-mono-cad text-[10px] tabular-nums text-[var(--cm-text-subtle)]">
              {badge}
            </span>
          )}
          <span
            className="cad-chevron-rot inline-flex text-[var(--cm-text-subtle)]"
            data-open={open ? 'true' : 'false'}
          >
            <CmChevronDownIcon size={11} />
          </span>
        </span>
      </button>
      {open && (
        <div className="p-2 border-t border-[var(--cm-border)] bg-[var(--cm-surface-solid)] space-y-2">
          {children}
        </div>
      )}
    </div>
  );
};

const FieldRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--cm-text-muted)]">
    <span className="truncate shrink-0">{label}</span>
    <div className="flex items-center justify-end gap-1 min-w-0 flex-1 max-w-[148px]">{children}</div>
  </label>
);

const inputCls =
  'w-full h-6 px-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[11px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-cyan)]';
const btnPrimaryCls =
  'h-6 px-2 rounded bg-[var(--cm-accent)] text-[#031318] font-semibold text-[10.5px] hover:brightness-110 transition disabled:opacity-45';
const btnGhostCls =
  'h-6 px-2 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[10.5px] text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)] hover:border-[var(--cm-border-strong)] transition disabled:opacity-45';
const btnDangerCls =
  'h-6 px-2 rounded border border-[#ef4444]/40 bg-[#ef4444]/10 text-[10.5px] text-[#f87171] hover:bg-[#ef4444]/20 transition disabled:opacity-45';

function triggerDownloadBlob(content: BlobPart, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ensureLayer(doc: DrawingDocument, name: string, color: string): { doc: DrawingDocument; layerId: string } {
  const existing = doc.layers.find((l) => l.name.toLowerCase() === name.toLowerCase());
  if (existing) return { doc, layerId: existing.id };
  const id = createId('lay');
  return {
    layerId: id,
    doc: {
      ...doc,
      layers: [
        ...doc.layers,
        {
          id,
          name,
          color,
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          visible: true,
          frozen: false,
          locked: false,
          plot: true,
        },
      ],
    },
  };
}

function getSafeWorldCenter(doc: DrawingDocument): Point2D {
  if (doc.entities.length === 0) return { x: 0, y: 0 };
  for (const e of doc.entities) {
    if (e.type === 'line') return { x: (e.p1.x + e.p2.x) / 2, y: (e.p1.y + e.p2.y) / 2 };
    if (e.type === 'circle' || e.type === 'arc') return { ...e.center };
    if (e.type === 'polyline' && e.points.length > 0) return { ...e.points[0] };
    if (e.type === 'point' || e.type === 'text' || e.type === 'blockref') return { ...e.position };
  }
  return { x: 0, y: 0 };
}

function pointGlyphSvgPath(pdmode: number) {
  const base = pdmode & 7;
  const circle = (pdmode & 32) !== 0;
  const square = (pdmode & 64) !== 0;
  return (
    <svg width="20" height="20" viewBox="-12 -12 24 24" className="shrink-0" aria-hidden="true">
      {circle && <circle cx="0" cy="0" r="6" fill="none" stroke="currentColor" strokeWidth="1.4" />}
      {square && <rect x="-6" y="-6" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.4" />}
      {base === 0 && <circle cx="0" cy="0" r="1.7" fill="currentColor" />}
      {base === 2 && <path d="M-9 0H9M0 -9V9" stroke="currentColor" strokeWidth="1.4" />}
      {base === 3 && <path d="M-7 -7L7 7M7 -7L-7 7" stroke="currentColor" strokeWidth="1.4" />}
      {base === 4 && <path d="M0 0V-9" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
  );
}

/* ── 1. GROUPS MANAGER PANEL ─────────────────────────────────────────────── */

export const StudioGroupsPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onSelectEntities,
}) => {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const groups = doc.groups ?? [];

  const handleCreateGroup = () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      setFeedback('Select one or more objects first.');
      return;
    }
    const name = newName.trim() || `GROUP_${groups.length + 1}`;
    const gid = createId('grp');
    const newGroup: EntityGroup = {
      id: gid,
      name,
      entityIds: ids,
      selectable: true,
    };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        groups: [...(prev.groups ?? []), newGroup],
        entities: prev.entities.map((e) => (ids.includes(e.id) ? { ...e, groupId: gid } : e)),
      }),
      true
    );
    setNewName('');
    setFeedback(`Created "${name}" (${ids.length} objects).`);
  };

  const handleTogglePickStyle = () => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          pickStyleGroup: !(prev.settings.pickStyleGroup ?? true),
        },
      }),
      false
    );
  };

  const handleToggleSelectable = (gid: string) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        groups: (prev.groups ?? []).map((g) => (g.id === gid ? { ...g, selectable: !g.selectable } : g)),
      }),
      true
    );
  };

  const handleAddSelected = (gid: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) {
      setFeedback('Select objects to add to this group.');
      return;
    }
    onUpdateDocument(
      (prev) => ({
        ...prev,
        groups: (prev.groups ?? []).map((g) =>
          g.id === gid ? { ...g, entityIds: Array.from(new Set([...g.entityIds, ...ids])) } : g
        ),
        entities: prev.entities.map((e) => (ids.includes(e.id) ? { ...e, groupId: gid } : e)),
      }),
      true
    );
    setFeedback(`Added ${ids.length} object(s).`);
  };

  const handleRemoveSelected = (gid: string) => {
    const ids = new Set(selectedIds);
    if (ids.size === 0) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        groups: (prev.groups ?? []).map((g) =>
          g.id === gid ? { ...g, entityIds: g.entityIds.filter((id) => !ids.has(id)) } : g
        ),
        entities: prev.entities.map((e) => (e.groupId === gid && ids.has(e.id) ? { ...e, groupId: undefined } : e)),
      }),
      true
    );
  };

  const handleUngroup = (gid: string) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        groups: (prev.groups ?? []).filter((g) => g.id !== gid),
        entities: prev.entities.map((e) => (e.groupId === gid ? { ...e, groupId: undefined } : e)),
      }),
      true
    );
    setFeedback('Group exploded.');
  };

  const handleCommitRename = (gid: string) => {
    const trimmed = renameText.trim();
    if (trimmed) {
      onUpdateDocument(
        (prev) => ({
          ...prev,
          groups: (prev.groups ?? []).map((g) => (g.id === gid ? { ...g, name: trimmed } : g)),
        }),
        true
      );
    }
    setEditingId(null);
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmGroupsIcon size={13} className="text-[var(--cm-cyan)]" />
          Groups ({groups.length})
        </span>
        <button
          type="button"
          onClick={handleTogglePickStyle}
          className={`h-5 px-1.5 rounded text-[10px] font-medium border transition ${
            doc.settings.pickStyleGroup ?? true
              ? 'border-[var(--cm-cyan)]/50 bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
              : 'border-[var(--cm-border)] text-[var(--cm-text-subtle)]'
          }`}
          title="PICKSTYLE — Select entire group together"
        >
          {doc.settings.pickStyleGroup ?? true ? 'PickStyle: ON' : 'PickStyle: OFF'}
        </button>
      </div>

      <PanelSection title="Create Group" badge={`${selectedIds.size} sel`}>
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateGroup()}
            placeholder="Group name (optional)"
            className={inputCls}
          />
          <button type="button" onClick={handleCreateGroup} className={`${btnPrimaryCls} shrink-0 flex items-center gap-1`}>
            <CmPlusIcon size={11} /> New
          </button>
        </div>
        {feedback && <div className="text-[10px] text-[var(--cm-cyan)]">{feedback}</div>}
      </PanelSection>

      <PanelSection title="Drawing Groups" badge={groups.length}>
        {groups.length === 0 ? (
          <div className="text-[10.5px] text-[var(--cm-text-subtle)] py-2 text-center">
            No groups yet. Select objects on canvas and click New.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
            {groups.map((grp) => {
              const liveCount = grp.entityIds.filter((id) => doc.entities.some((e) => e.id === id)).length;
              return (
                <div
                  key={grp.id}
                  className="p-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] space-y-1"
                >
                  <div className="flex items-center gap-1.5">
                    {editingId === grp.id ? (
                      <input
                        autoFocus
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onBlur={() => handleCommitRename(grp.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCommitRename(grp.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className={inputCls}
                      />
                    ) : (
                      <button
                        type="button"
                        onDoubleClick={() => {
                          setEditingId(grp.id);
                          setRenameText(grp.name);
                        }}
                        onClick={() => onSelectEntities?.(grp.entityIds)}
                        className="flex-1 text-left text-[11px] font-semibold text-[var(--cm-text)] truncate hover:text-[var(--cm-cyan)]"
                        title="Click to select group · Double-click to rename"
                      >
                        {grp.name}
                      </button>
                    )}
                    <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] shrink-0">
                      {liveCount}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleSelectable(grp.id)}
                      title={grp.selectable ? 'Selectable (click to disable)' : 'Not selectable (click to enable)'}
                      className="p-0.5 rounded hover:bg-[var(--cm-surface-hover)] text-[var(--cm-text-subtle)]"
                    >
                      {grp.selectable ? <CmEyeIcon size={12} /> : <CmEyeOffIcon size={12} />}
                    </button>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectEntities?.(grp.entityIds)}
                      className={btnGhostCls}
                    >
                      Select
                    </button>
                    <button type="button" onClick={() => handleAddSelected(grp.id)} className={btnGhostCls}>
                      + Add Sel
                    </button>
                    <button type="button" onClick={() => handleRemoveSelected(grp.id)} className={btnGhostCls}>
                      − Rem Sel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUngroup(grp.id)}
                      className={btnDangerCls}
                      title="Ungroup / Explode group"
                    >
                      Ungroup
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PanelSection>
    </div>
  );
};

/* ── 2. XREFS MANAGER PANEL ──────────────────────────────────────────────── */

export const StudioXrefsPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  onUpdateDocument,
  onImportBlockFile,
}) => {
  const xrefs = doc.xrefs ?? [];
  const [newName, setNewName] = useState('');
  const [refKind, setRefKind] = useState<'dwg' | 'pdf' | 'image' | 'dgn' | 'dwf'>('dwg');
  const [refType, setRefType] = useState<'attach' | 'overlay'>('attach');
  const [relinkTargetId, setRelinkTargetId] = useState<string | null>(null);
  const [xrefStatusMsg, setXrefStatusMsg] = useState<string | null>(null);
  const relinkInputRef = useRef<HTMLInputElement | null>(null);

  const handleRelinkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = relinkTargetId;
    setRelinkTargetId(null);
    if (!file || !targetId) return;
    const ext = file.name.toLowerCase().split('.').pop() || '';
    try {
      if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read image'));
          reader.readAsDataURL(file);
        });
        const dims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 750 });
          img.onerror = () => resolve({ w: 1000, h: 750 });
          img.src = dataUrl;
        });
        updateXref(targetId, {
          fileName: file.name,
          refKind: 'image',
          imageDataUrl: dataUrl,
          imageWidth: dims.w,
          imageHeight: dims.h,
          status: 'loaded',
        });
        setXrefStatusMsg(`Loaded image ${file.name} (${dims.w}×${dims.h})`);
      } else if (ext === 'dxf') {
        const text = await file.text();
        const rep = importFromDxf(text, file.name);
        if (rep.document) {
          updateXref(targetId, {
            fileName: file.name,
            refKind: 'dwg',
            entities: rep.document.entities,
            layers: rep.document.layers,
            status: 'loaded',
          });
          setXrefStatusMsg(`Linked DXF ${file.name} (${rep.document.entities.length} objects)`);
        } else {
          setXrefStatusMsg('Could not parse DXF reference.');
        }
      } else if (ext === 'dwg') {
        const buf = await file.arrayBuffer();
        const rep = await importFromDwgAsync(buf, file.name);
        if (rep.document) {
          updateXref(targetId, {
            fileName: file.name,
            refKind: 'dwg',
            entities: rep.document.entities,
            layers: rep.document.layers,
            status: 'loaded',
          });
          setXrefStatusMsg(`Linked DWG ${file.name} (${rep.document.entities.length} objects)`);
        } else {
          setXrefStatusMsg('Could not parse DWG reference.');
        }
      } else {
        setXrefStatusMsg(`Unsupported reference type: .${ext} (use DWG/DXF/PNG/JPG/SVG)`);
      }
    } catch (err) {
      setXrefStatusMsg(err instanceof Error ? err.message : 'Failed to relink reference.');
    }
  };

  const updateXref = (id: string, patch: Partial<ExternalReference>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        xrefs: (prev.xrefs ?? []).map((x) => (x.id === id ? { ...x, ...patch } : x)),
      }),
      true
    );
  };

  const handleAddReference = () => {
    const label = newName.trim() || `XREF_${xrefs.length + 1}`;
    const ext = refKind === 'image' ? '.png' : `.${refKind}`;
    const xr: ExternalReference = {
      id: createId('xref'),
      name: label,
      fileName: label.includes('.') ? label : `${label}${ext}`,
      type: refType,
      refKind,
      status: 'loaded',
      position: getSafeWorldCenter(doc),
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      fade: 25,
      clipEnabled: false,
      entities: [],
      attachedAt: new Date().toISOString(),
    };
    onUpdateDocument((prev) => ({ ...prev, xrefs: [...(prev.xrefs ?? []), xr] }), true);
    setNewName('');
  };

  const handleBindXref = (xr: ExternalReference) => {
    onUpdateDocument(
      (prev) => {
        const blkName = xr.name.replace(/[^a-zA-Z0-9_-]/g, '_');
        const nextBlocks = {
          ...prev.blocks,
          [blkName]: {
            name: blkName,
            basePoint: { x: 0, y: 0 },
            entities: xr.entities.map((e) => ({ ...e })),
            description: `Bound from XREF ${xr.fileName}`,
          },
        };
        const boundRef: BlockRefEntity = {
          id: createId('blkref'),
          type: 'blockref',
          blockName: blkName,
          layerId: prev.activeLayerId,
          color: 'BYLAYER',
          linetype: 'BYLAYER',
          lineweight: -1,
          transparency: 0,
          position: { ...xr.position },
          scaleX: xr.scaleX,
          scaleY: xr.scaleY,
          rotation: xr.rotation,
        };
        return {
          ...prev,
          blocks: nextBlocks,
          entities: [...prev.entities, boundRef],
          xrefs: (prev.xrefs ?? []).filter((x) => x.id !== xr.id),
        };
      },
      true
    );
  };

  const handleDetach = (id: string) => {
    onUpdateDocument((prev) => ({ ...prev, xrefs: (prev.xrefs ?? []).filter((x) => x.id !== id) }), true);
  };

  const handleReloadAll = () => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        xrefs: (prev.xrefs ?? []).map((x) => ({ ...x, status: 'loaded' as const })),
      }),
      false
    );
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmXrefsIcon size={13} className="text-[var(--cm-cyan)]" />
          External References ({xrefs.length})
        </span>
        <button type="button" onClick={handleReloadAll} className={`${btnGhostCls} flex items-center gap-1`}>
          <CmRefreshIcon size={11} /> Reload
        </button>
      </div>
      <input
        ref={relinkInputRef}
        type="file"
        accept=".dwg,.dxf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg"
        className="hidden"
        onChange={handleRelinkFile}
      />
      {xrefStatusMsg && (
        <div className="px-2 py-1 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px] text-[var(--cm-text-muted)]">
          {xrefStatusMsg}
        </div>
      )}

      <PanelSection title="Attach Reference">
        <button type="button" onClick={onImportBlockFile} className={`${btnPrimaryCls} w-full`}>
          Attach DWG / DXF / PDF / Image File...
        </button>
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Link name (e.g. Base_Plan)"
            className={inputCls}
          />
          <select value={refKind} onChange={(e) => setRefKind(e.target.value as typeof refKind)} className={`${inputCls} max-w-[66px]`}>
            <option value="dwg">DWG</option>
            <option value="pdf">PDF</option>
            <option value="image">IMG</option>
            <option value="dgn">DGN</option>
            <option value="dwf">DWF</option>
          </select>
        </div>
        <div className="flex items-center justify-between gap-1">
          <select value={refType} onChange={(e) => setRefType(e.target.value as typeof refType)} className={`${inputCls} max-w-[100px]`}>
            <option value="attach">Attach</option>
            <option value="overlay">Overlay</option>
          </select>
          <button type="button" onClick={handleAddReference} className={`${btnGhostCls} flex items-center gap-1`}>
            <CmPlusIcon size={11} /> Register Link
          </button>
        </div>
      </PanelSection>

      <PanelSection title="Attached References" badge={xrefs.length}>
        {xrefs.length === 0 ? (
          <div className="text-[10.5px] text-[var(--cm-text-subtle)] py-2 text-center">
            No external references attached.
          </div>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
            {xrefs.map((xr) => (
              <div key={xr.id} className="p-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[var(--cm-text)] truncate">{xr.name}</div>
                    <div className="text-[9.5px] text-[var(--cm-text-subtle)] truncate">
                      {xr.fileName} · {xr.type.toUpperCase()} · {xr.entities.length} obj
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase ${
                      xr.status === 'loaded'
                        ? 'bg-[#10b981]/20 text-[#34d399]'
                        : xr.status === 'unloaded'
                          ? 'bg-[#f59e0b]/20 text-[#fbbf24]'
                          : 'bg-[#ef4444]/20 text-[#f87171]'
                    }`}
                  >
                    {xr.status}
                  </span>
                </div>

                <FieldRow label="Fade %">
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={xr.fade}
                    onChange={(e) => updateXref(xr.id, { fade: Number(e.target.value) })}
                    className="flex-1 accent-[var(--cm-cyan)]"
                  />
                  <span className="font-mono-cad text-[10px] w-7 text-right">{xr.fade}%</span>
                </FieldRow>

                <div className="grid grid-cols-3 gap-1">
                  <label className="text-[9.5px] text-[var(--cm-text-subtle)]">
                    Scale X
                    <input
                      type="number"
                      step={0.1}
                      value={xr.scaleX}
                      onChange={(e) => updateXref(xr.id, { scaleX: Number(e.target.value) || 1 })}
                      className={inputCls}
                    />
                  </label>
                  <label className="text-[9.5px] text-[var(--cm-text-subtle)]">
                    Scale Y
                    <input
                      type="number"
                      step={0.1}
                      value={xr.scaleY}
                      onChange={(e) => updateXref(xr.id, { scaleY: Number(e.target.value) || 1 })}
                      className={inputCls}
                    />
                  </label>
                  <label className="text-[9.5px] text-[var(--cm-text-subtle)]">
                    Rot °
                    <input
                      type="number"
                      value={xr.rotation}
                      onChange={(e) => updateXref(xr.id, { rotation: Number(e.target.value) || 0 })}
                      className={inputCls}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-1 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      updateXref(xr.id, { status: xr.status === 'loaded' ? 'unloaded' : 'loaded' })
                    }
                    className={btnGhostCls}
                  >
                    {xr.status === 'loaded' ? 'Unload' : 'Load'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateXref(xr.id, { type: xr.type === 'attach' ? 'overlay' : 'attach' })}
                    className={btnGhostCls}
                  >
                    {xr.type === 'attach' ? 'To Overlay' : 'To Attach'}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateXref(xr.id, { clipEnabled: !xr.clipEnabled })}
                    className={btnGhostCls}
                  >
                    {xr.clipEnabled ? 'Unclip' : 'Clip'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRelinkTargetId(xr.id);
                      relinkInputRef.current?.click();
                    }}
                    className={btnGhostCls}
                    title="Attach the local DWG, DXF, or raster image file for this reference"
                  >
                    Relink…
                  </button>
                  <button type="button" onClick={() => handleBindXref(xr)} className={btnGhostCls}>
                    Bind
                  </button>
                  <button type="button" onClick={() => handleDetach(xr.id)} className={btnDangerCls}>
                    Detach
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </PanelSection>
    </div>
  );
};

/* ── 3. TEXT STYLE MANAGER PANEL ─────────────────────────────────────────── */

const CAD_FONT_FAMILIES = [
  'Inter',
  'Arial',
  'Consolas',
  'Courier New',
  'Roboto',
  'Segoe UI',
  'Times New Roman',
  'Georgia',
  'Verdana',
  'ISOCPEUR',
  'SIMPLEX',
  'ROMANS',
];

export const StudioTextStylePanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onExecuteCommand,
}) => {
  const styles = doc.textStyles;
  const activeStyle = styles.find((s) => s.id === doc.activeTextStyleId) ?? styles[0];
  const [newStyleName, setNewStyleName] = useState('');
  const [fontMsg, setFontMsg] = useState<string | null>(null);
  const [aliasSource, setAliasSource] = useState('');
  const [aliasTarget, setAliasTarget] = useState('Arial');
  const [customAliases, setCustomAliases] = useState(() => getRegisteredCustomFonts());
  const fontInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadFontFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeStyle) return;
    try {
      const buf = await file.arrayBuffer();
      const res = await registerUploadedCadFont(file.name, buf);
      updateStyle(activeStyle.id, {
        fontFamily: res.fontFamily,
        fontName: file.name,
        isShx: res.isShx,
      });
      setFontMsg(
        res.isShx
          ? res.glyphCount && res.glyphCount > 0
            ? `Loaded SHX vector font ${file.name} (${res.glyphCount} glyphs, ${res.format})`
            : `Registered SHX alias for ${file.name} (fallback font)`
          : `Loaded font ${file.name}`
      );
      setCustomAliases(getRegisteredCustomFonts());
    } catch (err) {
      setFontMsg(err instanceof Error ? err.message : 'Failed to load font.');
    }
  };

  const updateStyle = (id: string, patch: Partial<TextStyle>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        textStyles: prev.textStyles.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }),
      true
    );
  };

  const handleCreateStyle = () => {
    const name = newStyleName.trim() || `Style_${styles.length + 1}`;
    const next: TextStyle = {
      id: createId('txt'),
      name,
      fontFamily: activeStyle?.fontFamily ?? 'Arial',
      height: activeStyle?.height ?? 2.5,
      widthFactor: activeStyle?.widthFactor ?? 1,
      obliqueAngle: activeStyle?.obliqueAngle ?? 0,
    };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        textStyles: [...prev.textStyles, next],
        activeTextStyleId: next.id,
      }),
      true
    );
    setNewStyleName('');
  };

  const handleDeleteStyle = (id: string) => {
    if (styles.length <= 1) return;
    onUpdateDocument(
      (prev) => {
        const remaining = prev.textStyles.filter((s) => s.id !== id);
        return {
          ...prev,
          textStyles: remaining,
          activeTextStyleId: prev.activeTextStyleId === id ? remaining[0].id : prev.activeTextStyleId,
        };
      },
      true
    );
  };

  const handleApplyToSelection = () => {
    if (!activeStyle || selectedIds.size === 0) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((e) =>
          selectedIds.has(e.id) && (e.type === 'text' || e.type === 'mtext' || e.type === 'attdef')
            ? {
                ...e,
                styleId: activeStyle.id,
                ...(activeStyle.height > 0 ? { height: activeStyle.height } : {}),
              }
            : e
        ),
      }),
      true
    );
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmTextStyleIcon size={13} className="text-[var(--cm-cyan)]" />
          Text Styles ({styles.length})
        </span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onExecuteCommand('TEXT')} className={btnGhostCls}>
            + Text
          </button>
          <button type="button" onClick={() => onExecuteCommand('MTEXT')} className={btnGhostCls}>
            + MText
          </button>
        </div>
      </div>

      <PanelSection title="Styles" badge={activeStyle?.name}>
        <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
          {styles.map((st) => {
            const isActive = st.id === doc.activeTextStyleId;
            return (
              <div
                key={st.id}
                className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded border text-[11px] ${
                  isActive
                    ? 'border-[var(--cm-cyan)]/60 bg-[var(--cm-accent-soft)] text-[var(--cm-text)]'
                    : 'border-[var(--cm-border)] hover:bg-[var(--cm-surface-hover)] text-[var(--cm-text-muted)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => ({ ...prev, activeTextStyleId: st.id }), false)}
                  className="flex-1 text-left truncate flex items-center gap-1.5"
                >
                  {isActive && <CmCheckIcon size={11} className="text-[var(--cm-cyan)]" />}
                  <span className="truncate font-medium">{st.name}</span>
                </button>
                <span className="text-[9.5px] font-mono-cad text-[var(--cm-text-subtle)]">{st.height}</span>
                {styles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteStyle(st.id)}
                    className="p-0.5 text-[var(--cm-text-subtle)] hover:text-[#f87171]"
                    title="Delete style"
                  >
                    <CmTrashIcon size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-1 pt-1">
          <input
            type="text"
            value={newStyleName}
            onChange={(e) => setNewStyleName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateStyle()}
            placeholder="New text style name"
            className={inputCls}
          />
          <button type="button" onClick={handleCreateStyle} className={btnPrimaryCls}>
            Add
          </button>
        </div>
      </PanelSection>

      {activeStyle && (
        <PanelSection title={`Edit: ${activeStyle.name}`}>
          <FieldRow label="Font Family">
            <select
              value={activeStyle.fontFamily}
              onChange={(e) => updateStyle(activeStyle.id, { fontFamily: e.target.value })}
              className={inputCls}
            >
              {CAD_FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
              {!CAD_FONT_FAMILIES.includes(activeStyle.fontFamily) && (
                <option value={activeStyle.fontFamily}>{activeStyle.fontName || activeStyle.fontFamily}</option>
              )}
            </select>
          </FieldRow>
          <div className="flex items-center gap-1.5">
            <input
              ref={fontInputRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2,.shx"
              className="hidden"
              onChange={handleLoadFontFile}
            />
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              className={`${btnGhostCls} w-full`}
              title="Load a local TrueType/OpenType/WOFF2 font or register an SHX font alias"
            >
              Load Font (.ttf / .otf / .woff2 / .shx)…
            </button>
          </div>
          {fontMsg && (
            <div className="text-[9.5px] text-[var(--cm-cyan)] px-1">{fontMsg}</div>
          )}
          <div className="rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] p-1.5 space-y-1">
            <div className="text-[9.5px] font-semibold text-[var(--cm-text-muted)]">
              Missing Font Alias (.shx / .ttf → substitute)
            </div>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={aliasSource}
                onChange={(e) => setAliasSource(e.target.value)}
                placeholder="e.g. romans.shx"
                className={`${inputCls} flex-1 min-w-0`}
              />
              <select
                value={aliasTarget}
                onChange={(e) => setAliasTarget(e.target.value)}
                className={`${inputCls} w-24 shrink-0`}
              >
                {CAD_FONT_FAMILIES.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const src = aliasSource.trim();
                  if (!src) return;
                  registerCustomFontAlias(src, aliasTarget);
                  setCustomAliases(getRegisteredCustomFonts());
                  setFontMsg(`Mapped "${src}" → ${aliasTarget}`);
                  setAliasSource('');
                }}
                className={btnGhostCls}
              >
                Map
              </button>
            </div>
            {customAliases.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5 max-h-16 overflow-y-auto">
                {customAliases.map((a) => (
                  <span
                    key={a.stem}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--cm-border)] cm-surface-solid text-[9px] font-mono-cad"
                    title={`${a.stem} → ${a.family}`}
                  >
                    <span className="truncate max-w-[90px]">{a.stem}</span>
                    <button
                      type="button"
                      onClick={() => {
                        removeCustomFontAlias(a.stem);
                        setCustomAliases(getRegisteredCustomFonts());
                      }}
                      className="text-[var(--cm-text-subtle)] hover:text-rose-400"
                      title="Remove alias"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          <FieldRow label="Height">
            <input
              type="number"
              min={0}
              step={0.5}
              value={activeStyle.height}
              onChange={(e) => updateStyle(activeStyle.id, { height: Math.max(0, Number(e.target.value) || 0) })}
              className={inputCls}
            />
          </FieldRow>
          <FieldRow label="Width Factor">
            <input
              type="number"
              min={0.2}
              max={4}
              step={0.05}
              value={activeStyle.widthFactor}
              onChange={(e) => updateStyle(activeStyle.id, { widthFactor: Math.max(0.2, Number(e.target.value) || 1) })}
              className={inputCls}
            />
          </FieldRow>
          <FieldRow label="Oblique Angle°">
            <input
              type="number"
              min={-45}
              max={45}
              value={activeStyle.obliqueAngle}
              onChange={(e) => updateStyle(activeStyle.id, { obliqueAngle: Number(e.target.value) || 0 })}
              className={inputCls}
            />
          </FieldRow>
          <div className="grid grid-cols-2 gap-1 text-[10.5px] text-[var(--cm-text-muted)]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(activeStyle.backwards)}
                onChange={(e) => updateStyle(activeStyle.id, { backwards: e.target.checked })}
              />
              Backwards
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(activeStyle.upsideDown)}
                onChange={(e) => updateStyle(activeStyle.id, { upsideDown: e.target.checked })}
              />
              Upside down
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(activeStyle.vertical)}
                onChange={(e) => updateStyle(activeStyle.id, { vertical: e.target.checked })}
              />
              Vertical
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(activeStyle.annotative)}
                onChange={(e) => updateStyle(activeStyle.id, { annotative: e.target.checked })}
              />
              Annotative
            </label>
          </div>

          <div className="h-12 rounded border border-[var(--cm-border)] bg-[#071120] flex items-center justify-center overflow-hidden px-2">
            <span
              style={{
                fontFamily: activeStyle.fontFamily,
                transform: `scaleX(${activeStyle.widthFactor}) skewX(${-activeStyle.obliqueAngle}deg) ${
                  activeStyle.backwards ? 'scaleX(-1)' : ''
                } ${activeStyle.upsideDown ? 'scaleY(-1)' : ''}`,
              }}
              className="text-[18px] text-[#38bdf8] whitespace-nowrap"
            >
              AaBbCc 123
            </span>
          </div>

          <button
            type="button"
            disabled={selectedIds.size === 0}
            onClick={handleApplyToSelection}
            className={`${btnPrimaryCls} w-full`}
          >
            Apply Style to Selected Text ({selectedIds.size})
          </button>
        </PanelSection>
      )}
    </div>
  );
};

/* ── 4. DIMENSION STYLE MANAGER PANEL ────────────────────────────────────── */

const ARROW_STYLES: DimensionArrowStyle[] = [
  'closed',
  'closed_blank',
  'open',
  'open_30',
  'tick',
  'oblique',
  'dot',
  'dot_small',
  'box_filled',
  'datum_filled',
  'none',
];

export const StudioDimStylePanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onExecuteCommand,
}) => {
  const styles = doc.dimStyles;
  const activeStyle = styles.find((s) => s.id === doc.activeDimStyleId) ?? styles[0];
  const [newName, setNewName] = useState('');

  const updateStyle = (id: string, patch: Partial<DimensionStyle>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        dimStyles: prev.dimStyles.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }),
      true
    );
  };

  const handleCreate = () => {
    if (!activeStyle) return;
    const name = newName.trim() || `DIM_${styles.length + 1}`;
    const copy: DimensionStyle = { ...activeStyle, id: createId('dimst'), name };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        dimStyles: [...prev.dimStyles, copy],
        activeDimStyleId: copy.id,
      }),
      true
    );
    setNewName('');
  };

  const handleDelete = (id: string) => {
    if (styles.length <= 1) return;
    onUpdateDocument(
      (prev) => {
        const rest = prev.dimStyles.filter((s) => s.id !== id);
        return {
          ...prev,
          dimStyles: rest,
          activeDimStyleId: prev.activeDimStyleId === id ? rest[0].id : prev.activeDimStyleId,
        };
      },
      true
    );
  };

  const handleApplyToSelection = () => {
    if (!activeStyle || selectedIds.size === 0) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((e) =>
          selectedIds.has(e.id) && e.type === 'dimension'
            ? ({
                ...e,
                styleId: activeStyle.id,
                textHeight: activeStyle.textHeight,
                arrowSize: activeStyle.arrowSize,
                arrowStyle: activeStyle.arrowStyle,
                precision: activeStyle.precision,
                unitFormat: activeStyle.unitFormat,
                overallScale: activeStyle.overallScale,
              } as DimensionEntity)
            : e
        ),
      }),
      true
    );
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmDimStyleIcon size={13} className="text-[var(--cm-cyan)]" />
          Dim Styles ({styles.length})
        </span>
        <button type="button" onClick={() => onExecuteCommand('DIMSTYLE')} className={btnGhostCls}>
          Full Dialog
        </button>
      </div>

      <PanelSection title="Styles" badge={activeStyle?.name}>
        <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
          {styles.map((st) => {
            const isActive = st.id === doc.activeDimStyleId;
            return (
              <div
                key={st.id}
                className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded border text-[11px] ${
                  isActive
                    ? 'border-[var(--cm-cyan)]/60 bg-[var(--cm-accent-soft)] text-[var(--cm-text)]'
                    : 'border-[var(--cm-border)] hover:bg-[var(--cm-surface-hover)] text-[var(--cm-text-muted)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => ({ ...prev, activeDimStyleId: st.id }), false)}
                  className="flex-1 text-left truncate flex items-center gap-1.5"
                >
                  {isActive && <CmCheckIcon size={11} className="text-[var(--cm-cyan)]" />}
                  <span className="truncate font-medium">{st.name}</span>
                </button>
                <span className="text-[9.5px] font-mono-cad text-[var(--cm-text-subtle)]">
                  ×{st.overallScale ?? 1}
                </span>
                {styles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDelete(st.id)}
                    className="p-0.5 text-[var(--cm-text-subtle)] hover:text-[#f87171]"
                  >
                    <CmTrashIcon size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-1">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="Duplicate as..."
            className={inputCls}
          />
          <button type="button" onClick={handleCreate} className={btnPrimaryCls}>
            Add
          </button>
        </div>
      </PanelSection>

      {activeStyle && (
        <>
          <div className="h-14 rounded border border-[var(--cm-border)] bg-[#071120] flex items-center justify-center">
            <svg width="210" height="44" viewBox="0 0 210 44">
              <line x1="25" y1="36" x2="25" y2="10" stroke="#64748b" strokeWidth="1" />
              <line x1="185" y1="36" x2="185" y2="10" stroke="#64748b" strokeWidth="1" />
              <line x1="25" y1="16" x2="185" y2="16" stroke={activeStyle.color || '#38bdf8'} strokeWidth="1.2" />
              <polygon points="25,16 33,13 33,19" fill={activeStyle.color || '#38bdf8'} />
              <polygon points="185,16 177,13 177,19" fill={activeStyle.color || '#38bdf8'} />
              <text
                x="105"
                y={activeStyle.textPlacement === 'below' ? 28 : activeStyle.textPlacement === 'centered' ? 20 : 12}
                textAnchor="middle"
                fill={activeStyle.textColor || '#f8fafc'}
                fontSize="11"
                fontFamily="monospace"
              >
                {activeStyle.textPrefix || ''}
                {(1250).toFixed(activeStyle.precision)}
                {activeStyle.unitSuffix || activeStyle.textSuffix || ''}
              </text>
            </svg>
          </div>

          <PanelSection title="Geometry & Text">
            <FieldRow label="Text Height">
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={activeStyle.textHeight}
                onChange={(e) => updateStyle(activeStyle.id, { textHeight: Number(e.target.value) || 2.5 })}
                className={inputCls}
              />
            </FieldRow>
            <FieldRow label="Arrow Size">
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={activeStyle.arrowSize}
                onChange={(e) => updateStyle(activeStyle.id, { arrowSize: Number(e.target.value) || 2.5 })}
                className={inputCls}
              />
            </FieldRow>
            <FieldRow label="Arrow Style">
              <select
                value={activeStyle.arrowStyle || 'closed'}
                onChange={(e) => updateStyle(activeStyle.id, { arrowStyle: e.target.value as DimensionArrowStyle })}
                className={inputCls}
              >
                {ARROW_STYLES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </FieldRow>
            <FieldRow label="Overall Scale">
              <input
                type="number"
                min={0.01}
                step={1}
                value={activeStyle.overallScale ?? 1}
                onChange={(e) => updateStyle(activeStyle.id, { overallScale: Math.max(0.01, Number(e.target.value) || 1) })}
                className={inputCls}
              />
            </FieldRow>
            <FieldRow label="Precision">
              <select
                value={activeStyle.precision}
                onChange={(e) => updateStyle(activeStyle.id, { precision: Number(e.target.value) })}
                className={inputCls}
              >
                {[0, 1, 2, 3, 4].map((p) => (
                  <option key={p} value={p}>0{p > 0 ? `.${'0'.repeat(p)}` : ''}</option>
                ))}
              </select>
            </FieldRow>
            <FieldRow label="Unit Format">
              <select
                value={activeStyle.unitFormat}
                onChange={(e) => updateStyle(activeStyle.id, { unitFormat: e.target.value as LinearUnitFormat })}
                className={inputCls}
              >
                <option value="Decimal">Decimal</option>
                <option value="Architectural">Architectural</option>
                <option value="Engineering">Engineering</option>
                <option value="Fractional">Fractional</option>
                <option value="Scientific">Scientific</option>
              </select>
            </FieldRow>
            <FieldRow label="Placement">
              <select
                value={activeStyle.textPlacement}
                onChange={(e) =>
                  updateStyle(activeStyle.id, { textPlacement: e.target.value as 'above' | 'centered' | 'below' })
                }
                className={inputCls}
              >
                <option value="above">Above</option>
                <option value="centered">Centered</option>
                <option value="below">Below</option>
              </select>
            </FieldRow>
            <FieldRow label="Fit Mode">
              <select
                value={activeStyle.fitMode || 'best'}
                onChange={(e) => updateStyle(activeStyle.id, { fitMode: e.target.value as DimensionFitMode })}
                className={inputCls}
              >
                <option value="best">Best Fit</option>
                <option value="arrows">Arrows First</option>
                <option value="text">Text First</option>
                <option value="both">Both Outside</option>
                <option value="always_inside">Always Inside</option>
              </select>
            </FieldRow>
            <FieldRow label="Tolerance">
              <select
                value={activeStyle.toleranceMode || 'none'}
                onChange={(e) =>
                  updateStyle(activeStyle.id, { toleranceMode: e.target.value as DimensionToleranceMode })
                }
                className={inputCls}
              >
                <option value="none">None</option>
                <option value="symmetrical">Symmetrical</option>
                <option value="deviation">Deviation</option>
                <option value="limits">Limits</option>
              </select>
            </FieldRow>
            <FieldRow label="Line Color">
              <input
                type="color"
                value={activeStyle.color?.startsWith('#') ? activeStyle.color : '#38bdf8'}
                onChange={(e) => updateStyle(activeStyle.id, { color: e.target.value, dimLineColor: e.target.value })}
                className="w-8 h-6 rounded border border-[var(--cm-border)] bg-transparent"
              />
            </FieldRow>
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={handleApplyToSelection}
              className={`${btnPrimaryCls} w-full`}
            >
              Apply to Selected Dims ({selectedIds.size})
            </button>
          </PanelSection>
        </>
      )}
    </div>
  );
};

/* ── 5. POINT STYLE (PDMODE / PDSIZE) PANEL ──────────────────────────────── */

export const StudioPointStylePanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  onUpdateDocument,
  onExecuteCommand,
  onSelectEntities,
}) => {
  const pdmode = doc.settings.pdmode ?? 34;
  const pdsize = doc.settings.pdsize ?? 6;
  const pointEntities = useMemo(() => doc.entities.filter((e) => e.type === 'point'), [doc.entities]);

  const setPointStyle = (nextMode: number, nextSize: number) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          pdmode: nextMode,
          pdsize: Math.max(1, Math.min(48, nextSize)),
        },
      }),
      true
    );
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmPointStyleIcon size={13} className="text-[var(--cm-cyan)]" />
          Point Style
        </span>
        <span className="font-mono-cad text-[10px] text-[var(--cm-cyan)]">PDMODE {pdmode}</span>
      </div>

      <PanelSection title="Marker Glyph (PDMODE)" badge={pointEntities.length}>
        <div className="grid grid-cols-5 gap-1">
          {POINT_STYLE_MODES.map((m) => (
            <button
              key={m.pdmode}
              type="button"
              title={`${m.label} (PDMODE ${m.pdmode})`}
              onClick={() => setPointStyle(m.pdmode, pdsize)}
              className={`h-10 rounded border flex flex-col items-center justify-center transition ${
                pdmode === m.pdmode
                  ? 'border-[var(--cm-cyan)] bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                  : 'border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[var(--cm-text-muted)] hover:border-[var(--cm-border-strong)] hover:text-[var(--cm-text)]'
              }`}
            >
              {pointGlyphSvgPath(m.pdmode)}
              <span className="text-[8.5px] font-mono-cad leading-none mt-0.5">{m.pdmode}</span>
            </button>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="Marker Size (PDSIZE)">
        <FieldRow label="Point Size">
          <input
            type="range"
            min={1}
            max={32}
            value={pdsize}
            onChange={(e) => setPointStyle(pdmode, Number(e.target.value))}
            className="flex-1 accent-[var(--cm-cyan)]"
          />
          <input
            type="number"
            min={1}
            max={48}
            value={pdsize}
            onChange={(e) => setPointStyle(pdmode, Number(e.target.value) || 6)}
            className={`${inputCls} w-12`}
          />
        </FieldRow>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => onExecuteCommand('POINT')} className={`${btnPrimaryCls} flex-1`}>
            Place Point
          </button>
          <button
            type="button"
            disabled={pointEntities.length === 0}
            onClick={() => onSelectEntities?.(pointEntities.map((p) => p.id))}
            className={`${btnGhostCls} flex-1`}
          >
            Select All ({pointEntities.length})
          </button>
        </div>
      </PanelSection>
    </div>
  );
};

/* ── 6. HATCH & GRADIENT STUDIO PANEL ────────────────────────────────────── */

export const StudioHatchPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onExecuteCommand,
}) => {
  const [search, setSearch] = useState('');
  const selectedHatches = useMemo(
    () => doc.entities.filter((e): e is HatchEntity => selectedIds.has(e.id) && e.type === 'hatch'),
    [doc.entities, selectedIds]
  );
  const firstHatch = selectedHatches[0];

  const pattern: HatchPatternName = firstHatch?.pattern ?? doc.settings.hatchPattern ?? 'ANSI31';
  const scale = firstHatch?.scale ?? doc.settings.hatchScale ?? 10;
  const angle = firstHatch?.angle ?? doc.settings.hatchAngle ?? 0;
  const transparency = firstHatch?.transparency ?? doc.settings.hatchTransparency ?? 0;
  const doubleHatch = firstHatch?.doubleHatch ?? doc.settings.hatchDouble ?? false;
  const associative = firstHatch?.associative ?? doc.settings.hatchAssociative ?? true;
  const gradType: HatchGradientType = firstHatch?.gradientType ?? doc.settings.hatchGradientType ?? 'linear';
  const gradC1 = firstHatch?.gradientColor1 ?? doc.settings.hatchGradientColor1 ?? '#0ea5e9';
  const gradC2 = firstHatch?.gradientColor2 ?? doc.settings.hatchGradientColor2 ?? '#1e293b';

  const filteredPatterns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HATCH_PATTERN_CATALOG.filter(
      (p) => !q || p.id.toLowerCase().includes(q) || p.label.toLowerCase().includes(q)
    ).slice(0, 36);
  }, [search]);

  const applyHatchUpdate = (patch: Partial<HatchEntity>, settingsPatch: Record<string, unknown>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, ...settingsPatch },
        entities:
          selectedHatches.length > 0
            ? prev.entities.map((e) => (selectedIds.has(e.id) && e.type === 'hatch' ? { ...e, ...patch } : e))
            : prev.entities,
      }),
      true
    );
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmHatchIcon size={13} className="text-[var(--cm-cyan)]" />
          Hatch & Gradient
        </span>
        <button type="button" onClick={() => onExecuteCommand('HATCH')} className={btnPrimaryCls}>
          + Hatch
        </button>
      </div>

      {selectedHatches.length > 0 && (
        <div className="px-2 py-1 rounded bg-[var(--cm-accent-soft)] text-[10px] text-[var(--cm-cyan)]">
          Editing {selectedHatches.length} selected hatch object(s) live.
        </div>
      )}

      <PanelSection title="Pattern Gallery" badge={pattern}>
        <div className="relative">
          <CmSearchIcon size={11} className="absolute left-2 top-1.5 text-[var(--cm-text-subtle)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ANSI, ISO, BRICK, SOLID..."
            className={`${inputCls} pl-6`}
          />
        </div>
        <div className="grid grid-cols-4 gap-1 max-h-40 overflow-y-auto pr-0.5">
          {filteredPatterns.map((p) => {
            const swatch = p.id === 'SOLID' || p.id === 'GRADIENT' ? '' : renderHatchSwatchSvgPath(p.id, 36, 24);
            return (
              <button
                key={p.id}
                type="button"
                title={p.label}
                onClick={() => applyHatchUpdate({ pattern: p.id }, { hatchPattern: p.id })}
                className={`p-0.5 rounded border text-center transition ${
                  pattern === p.id
                    ? 'border-[var(--cm-cyan)] bg-[var(--cm-accent-soft)]'
                    : 'border-[var(--cm-border)] bg-[#071120] hover:border-[var(--cm-border-strong)]'
                }`}
              >
                <div className="h-6 rounded-sm overflow-hidden flex items-center justify-center bg-[#071120]">
                  {p.id === 'SOLID' ? (
                    <div className="w-full h-full bg-[var(--cm-cyan)]/75" />
                  ) : p.id === 'GRADIENT' ? (
                    <div
                      className="w-full h-full"
                      style={{ background: `linear-gradient(135deg, ${gradC1}, ${gradC2})` }}
                    />
                  ) : (
                    <svg width="36" height="24" viewBox="0 0 36 24">
                      <path d={swatch} stroke="#94a3b8" strokeWidth="0.9" fill="none" />
                    </svg>
                  )}
                </div>
                <div className="text-[8px] font-mono-cad text-[var(--cm-text-muted)] truncate mt-0.5">
                  {p.id}
                </div>
              </button>
            );
          })}
        </div>
      </PanelSection>

      <PanelSection title="Properties">
        <FieldRow label="Scale">
          <input
            type="number"
            min={0.1}
            step={1}
            value={scale}
            onChange={(e) => {
              const v = Math.max(0.1, Number(e.target.value) || 1);
              applyHatchUpdate({ scale: v }, { hatchScale: v });
            }}
            className={inputCls}
          />
        </FieldRow>
        <FieldRow label="Angle °">
          <input
            type="number"
            min={0}
            max={360}
            value={angle}
            onChange={(e) => {
              const v = Number(e.target.value) || 0;
              applyHatchUpdate({ angle: v }, { hatchAngle: v });
            }}
            className={inputCls}
          />
        </FieldRow>
        <FieldRow label="Transparency">
          <input
            type="range"
            min={0}
            max={90}
            value={transparency}
            onChange={(e) => {
              const v = Number(e.target.value);
              applyHatchUpdate({ transparency: v }, { hatchTransparency: v });
            }}
            className="flex-1 accent-[var(--cm-cyan)]"
          />
          <span className="font-mono-cad text-[10px] w-7 text-right">{transparency}%</span>
        </FieldRow>
        <div className="flex items-center gap-3 text-[10.5px] text-[var(--cm-text-muted)]">
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={doubleHatch}
              onChange={(e) => applyHatchUpdate({ doubleHatch: e.target.checked }, { hatchDouble: e.target.checked })}
            />
            Double
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={associative}
              onChange={(e) => applyHatchUpdate({ associative: e.target.checked }, { hatchAssociative: e.target.checked })}
            />
            Associative
          </label>
        </div>
      </PanelSection>

      {pattern === 'GRADIENT' && (
        <PanelSection title="Gradient Settings">
          <FieldRow label="Type">
            <select
              value={gradType}
              onChange={(e) =>
                applyHatchUpdate(
                  { gradientType: e.target.value as HatchGradientType },
                  { hatchGradientType: e.target.value }
                )
              }
              className={inputCls}
            >
              {GRADIENT_PRESET_CATALOG.map((g) => (
                <option key={g.id} value={g.id}>{g.label}</option>
              ))}
            </select>
          </FieldRow>
          <div className="flex items-center gap-2 text-[10.5px]">
            <label className="flex items-center gap-1 flex-1">
              C1
              <input
                type="color"
                value={gradC1}
                onChange={(e) => applyHatchUpdate({ gradientColor1: e.target.value }, { hatchGradientColor1: e.target.value })}
                className="w-7 h-5"
              />
            </label>
            <label className="flex items-center gap-1 flex-1">
              C2
              <input
                type="color"
                value={gradC2}
                onChange={(e) => applyHatchUpdate({ gradientColor2: e.target.value }, { hatchGradientColor2: e.target.value })}
                className="w-7 h-5"
              />
            </label>
          </div>
        </PanelSection>
      )}
    </div>
  );
};

/* ── 7. DRAWING SETTINGS PANEL ───────────────────────────────────────────── */

const OSNAP_KEYS: OSnapMode[] = [
  'endpoint',
  'midpoint',
  'center',
  'node',
  'quadrant',
  'intersection',
  'perpendicular',
  'tangent',
  'nearest',
];

export const StudioDrawingSettingsPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  onUpdateDocument,
}) => {
  const s = doc.settings;
  const patchSettings = (patch: Partial<DrawingDocument['settings']>) => {
    onUpdateDocument((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }), false);
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-[var(--cm-text)]">
        <CmDrawingSettingsIcon size={13} className="text-[var(--cm-cyan)]" />
        Drawing Settings
      </div>

      <PanelSection title="Units & Precision">
        <FieldRow label="Drawing Units">
          <select value={s.units} onChange={(e) => patchSettings({ units: e.target.value as UnitName })} className={inputCls}>
            <option value="mm">Millimeters (mm)</option>
            <option value="cm">Centimeters (cm)</option>
            <option value="m">Meters (m)</option>
            <option value="km">Kilometers (km)</option>
            <option value="in">Inches (in)</option>
            <option value="ft">Feet (ft)</option>
            <option value="unitless">Unitless</option>
          </select>
        </FieldRow>
        <FieldRow label="Linear Format">
          <select
            value={s.linearUnitFormat || 'Decimal'}
            onChange={(e) => patchSettings({ linearUnitFormat: e.target.value as LinearUnitFormat })}
            className={inputCls}
          >
            <option value="Decimal">Decimal</option>
            <option value="Architectural">Architectural</option>
            <option value="Engineering">Engineering</option>
            <option value="Fractional">Fractional</option>
            <option value="Scientific">Scientific</option>
          </select>
        </FieldRow>
        <FieldRow label="Precision">
          <select value={s.precision} onChange={(e) => patchSettings({ precision: Number(e.target.value) })} className={inputCls}>
            {[0, 1, 2, 3, 4, 5, 6].map((p) => (
              <option key={p} value={p}>{p} decimals</option>
            ))}
          </select>
        </FieldRow>
        <FieldRow label="Angular Format">
          <select
            value={s.angularUnitFormat || 'DecimalDegrees'}
            onChange={(e) => patchSettings({ angularUnitFormat: e.target.value as AngularUnitFormat })}
            className={inputCls}
          >
            <option value="DecimalDegrees">Decimal Degrees</option>
            <option value="DegMinSec">Deg/Min/Sec</option>
            <option value="Grads">Grads</option>
            <option value="Radians">Radians</option>
            <option value="Surveyor">Surveyor</option>
          </select>
        </FieldRow>
        <FieldRow label="Base Direction">
          <select
            value={s.angleBaseDirection || 'east'}
            onChange={(e) => patchSettings({ angleBaseDirection: e.target.value as AngleBaseDirection })}
            className={inputCls}
          >
            <option value="east">East (0°)</option>
            <option value="north">North (90°)</option>
            <option value="west">West (180°)</option>
            <option value="south">South (270°)</option>
          </select>
        </FieldRow>
      </PanelSection>

      <PanelSection title="Grid, Snap & Tracking">
        <div className="grid grid-cols-2 gap-1 text-[10.5px] text-[var(--cm-text-muted)]">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.grid} onChange={(e) => patchSettings({ grid: e.target.checked })} />
            Grid (F7)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.snap} onChange={(e) => patchSettings({ snap: e.target.checked })} />
            Snap (F9)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.ortho} onChange={(e) => patchSettings({ ortho: e.target.checked })} />
            Ortho (F8)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.polar} onChange={(e) => patchSettings({ polar: e.target.checked })} />
            Polar (F10)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.osnap} onChange={(e) => patchSettings({ osnap: e.target.checked })} />
            OSNAP (F3)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.otrack} onChange={(e) => patchSettings({ otrack: e.target.checked })} />
            OTrack (F11)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={s.dynInput} onChange={(e) => patchSettings({ dynInput: e.target.checked })} />
            Dyn Input
          </label>
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={s.lineweightDisplay}
              onChange={(e) => patchSettings({ lineweightDisplay: e.target.checked })}
            />
            Lineweights
          </label>
        </div>
        <FieldRow label="Grid Spacing">
          <input
            type="number"
            min={0.5}
            value={s.gridSpacing}
            onChange={(e) => patchSettings({ gridSpacing: Math.max(0.1, Number(e.target.value) || 10) })}
            className={inputCls}
          />
        </FieldRow>
        <FieldRow label="Snap Spacing">
          <input
            type="number"
            min={0.5}
            value={s.snapSpacing}
            onChange={(e) => patchSettings({ snapSpacing: Math.max(0.1, Number(e.target.value) || 5) })}
            className={inputCls}
          />
        </FieldRow>
        <FieldRow label="Polar Angle °">
          <select value={s.polarAngle} onChange={(e) => patchSettings({ polarAngle: Number(e.target.value) })} className={inputCls}>
            {[5, 10, 15, 30, 45, 90].map((a) => (
              <option key={a} value={a}>{a}°</option>
            ))}
          </select>
        </FieldRow>
        <div className="grid grid-cols-3 gap-1 pt-1 border-t border-[var(--cm-border)]/50 text-[9.5px] text-[var(--cm-text-muted)]">
          {OSNAP_KEYS.map((mode) => (
            <label key={mode} className="flex items-center gap-1 capitalize truncate">
              <input
                type="checkbox"
                checked={Boolean(s.osnapModes[mode])}
                onChange={(e) =>
                  patchSettings({
                    osnapModes: { ...s.osnapModes, [mode]: e.target.checked },
                  })
                }
              />
              {mode.slice(0, 5)}
            </label>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="Scale, Limits & Display" defaultOpen={false}>
        <FieldRow label="LTSCALE">
          <input
            type="number"
            min={0.05}
            step={0.5}
            value={s.ltscale ?? 1}
            onChange={(e) => patchSettings({ ltscale: Math.max(0.05, Number(e.target.value) || 1) })}
            className={inputCls}
          />
        </FieldRow>
        <FieldRow label="Anno Scale">
          <select
            value={s.annoScale || '1:1'}
            onChange={(e) => {
              const name = e.target.value;
              const match = doc.annoScaleList?.find((x) => x.name === name);
              patchSettings({ annoScale: name, annoScaleRatio: match?.ratio ?? 1 });
            }}
            className={inputCls}
          >
            {(doc.annoScaleList ?? [
              { name: '1:1', ratio: 1 },
              { name: '1:10', ratio: 10 },
              { name: '1:20', ratio: 20 },
              { name: '1:50', ratio: 50 },
              { name: '1:100', ratio: 100 },
              { name: '1:200', ratio: 200 },
              { name: '1:500', ratio: 500 },
            ]).map((sc) => (
              <option key={sc.name} value={sc.name}>{sc.name}</option>
            ))}
          </select>
        </FieldRow>
        <FieldRow label="Crosshair %">
          <input
            type="range"
            min={5}
            max={100}
            value={s.crosshairSize}
            onChange={(e) => patchSettings({ crosshairSize: Number(e.target.value) })}
            className="flex-1 accent-[var(--cm-cyan)]"
          />
          <span className="font-mono-cad text-[10px] w-7 text-right">{s.crosshairSize}</span>
        </FieldRow>
        <FieldRow label="Canvas BG">
          <input
            type="color"
            value={s.backgroundColor?.startsWith('#') ? s.backgroundColor : '#090d16'}
            onChange={(e) => patchSettings({ backgroundColor: e.target.value })}
            className="w-8 h-6 rounded border border-[var(--cm-border)] bg-transparent"
          />
        </FieldRow>
        <FieldRow label="Show Grips">
          <input
            type="checkbox"
            checked={s.showGrips ?? true}
            onChange={(e) => patchSettings({ showGrips: e.target.checked })}
          />
        </FieldRow>
      </PanelSection>
    </div>
  );
};

/* ── 8. PRINT & PLOT MANAGER PANEL ───────────────────────────────────────── */

export const StudioPrintManagerPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  activeLayoutId,
  onSwitchLayout,
  onUpdateDocument,
  onOpenPlot,
}) => {
  const activeLayout = doc.layouts.find((l) => l.id === activeLayoutId) ?? doc.layouts[0];
  const setup: PageSetup = activeLayout?.pageSetup ?? {
    paperSize: activeLayout?.paperSize ?? 'A3',
    orientation: activeLayout?.orientation ?? 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 1,
    colorMode: 'color',
    useLineweights: true,
    plotStyleTable: 'acad',
    quality: 'normal',
    dpi: 300,
    copies: 1,
    centerPlot: true,
  };
  const [setupName, setSetupName] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [showPenEditor, setShowPenEditor] = useState(false);
  const [newPenKey, setNewPenKey] = useState('1');
  const [globalLib, setGlobalLib] = useState(() => loadGlobalPlotStyleLibrary());
  const ctbInputRef = useRef<HTMLInputElement | null>(null);
  const etransmitInputRef = useRef<HTMLInputElement | null>(null);
  const [checkedSheetIds, setCheckedSheetIds] = useState<Set<string>>(
    () => new Set(doc.layouts.filter((l) => !l.isModel).map((l) => l.id))
  );
  const [etOpts, setEtOpts] = useState({
    includeDxf: true,
    includePdf: true,
    includeFonts: true,
    includePlotStyles: true,
  });
  const [etDropActive, setEtDropActive] = useState(false);
  const etPreview = useMemo(() => previewETransmitPackage(doc, etOpts), [doc, etOpts]);

  const activeStyleFile = setup.plotStyleFile || 'custom_acad.ctb';
  const activePenMap = doc.customPlotStyles?.[activeStyleFile] || {};
  const activePenKeys = Object.keys(activePenMap).sort((a, b) => {
    const na = parseInt(a, 10);
    const nb = parseInt(b, 10);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });

  const updatePenRule = (
    key: string,
    patch: Partial<{ color?: string; lineweight?: number; screening?: number }>
  ) => {
    const current = activePenMap[key] || {};
    const nextRule = { ...current, ...patch };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        customPlotStyles: {
          ...(prev.customPlotStyles || {}),
          [activeStyleFile]: {
            ...(prev.customPlotStyles?.[activeStyleFile] || {}),
            [key]: nextRule,
          },
        },
        layouts: prev.layouts.map((l) =>
          l.id === activeLayout.id
            ? { ...l, pageSetup: { ...setup, plotStyleFile: activeStyleFile, plotWithStyles: true } }
            : l
        ),
      }),
      false
    );
  };

  const removePenRule = (key: string) => {
    onUpdateDocument(
      (prev) => {
        const nextMap = { ...(prev.customPlotStyles?.[activeStyleFile] || {}) };
        delete nextMap[key];
        return {
          ...prev,
          customPlotStyles: {
            ...(prev.customPlotStyles || {}),
            [activeStyleFile]: nextMap,
          },
        };
      },
      true
    );
  };

  const exportActivePlotStyleJson = () => {
    const payload = JSON.stringify({ name: activeStyleFile, pens: activePenMap }, null, 2);
    const outName = activeStyleFile.endsWith('.json') ? activeStyleFile : `${activeStyleFile}.json`;
    triggerDownloadBlob(payload, outName, 'application/json');
    setStatus(`Exported ${outName} (${activePenKeys.length} pen rules).`);
  };

  const exportActivePlotStyleCsv = () => {
    const lines = ['# ACI/Style,Color,Lineweight(mm),Screening(%)'];
    for (const k of activePenKeys) {
      const r = activePenMap[k];
      lines.push(`${k},${r.color || ''},${r.lineweight ?? ''},${r.screening ?? ''}`);
    }
    const outName = `${activeStyleFile.replace(/\.(ctb|stb|json|csv)$/i, '')}.csv`;
    triggerDownloadBlob(lines.join('\n'), outName, 'text/csv');
    setStatus(`Exported ${outName}.`);
  };

  const handleLoadCtbFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = await parseBinaryPlotStyleBuffer(buf, file.name);
      const ruleCount = Object.keys(parsed.pens).length;
      if (ruleCount === 0) {
        setStatus(`No readable pen overrides in ${file.name} (supports binary/JSON/CSV CTB/STB).`);
        return;
      }
      onUpdateDocument(
        (prev) => ({
          ...prev,
          customPlotStyles: {
            ...(prev.customPlotStyles || {}),
            [parsed.name]: parsed.pens,
          },
          layouts: prev.layouts.map((l) =>
            l.id === activeLayout.id
              ? { ...l, pageSetup: { ...setup, plotStyleFile: parsed.name, plotWithStyles: true } }
              : l
          ),
        }),
        true
      );
      setStatus(
        `Loaded ${parsed.binary ? 'binary ' : ''}${parsed.name} (${ruleCount} pen rules).`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not load plot style file.');
    }
  };

  const patchSetup = (patch: Partial<PageSetup>) => {
    const next = { ...setup, ...patch };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === activeLayout.id
            ? {
                ...l,
                paperSize: next.paperSize,
                orientation: next.orientation,
                pageSetup: next,
              }
            : l
        ),
      }),
      false
    );
  };

  const handleAddLayout = () => {
    const id = createId('lay');
    const paperCount = doc.layouts.filter((l) => !l.isModel).length;
    const newLayout: LayoutTab = {
      id,
      name: `Sheet ${paperCount + 1}`,
      isModel: false,
      paperSize: 'A3',
      orientation: 'landscape',
      titleBlock: {
        projectTitle: doc.metadata.title || 'CAD Master Project',
        drawingTitle: `Sheet ${paperCount + 1}`,
        drawingNo: `A-10${paperCount + 1}`,
        revision: 'A',
        scaleLabel: 'NTS',
        drawnBy: doc.metadata.author || 'Engineer',
        checkedBy: '',
        date: new Date().toISOString().slice(0, 10),
      },
      viewports: [
        {
          id: createId('vp'),
          x: 20,
          y: 10,
          width: 390,
          height: 277,
          modelCenter: getSafeWorldCenter(doc),
          modelScale: 0.01,
          showBorder: true,
          on: true,
        },
      ],
      showTitleBlock: false,
      pageSetup: {
        ...setup,
        paperSize: 'A3',
        orientation: 'landscape',
        plotArea: 'layout',
        margins: { left: 20, top: 10, right: 10, bottom: 10 },
      },
    };
    onUpdateDocument((prev) => ({ ...prev, layouts: [...prev.layouts, newLayout] }), true);
    onSwitchLayout(id);
  };

  const handleSaveSetupPreset = () => {
    const name = setupName.trim() || `${setup.paperSize}-${setup.orientation}`;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        savedPageSetups: { ...(prev.savedPageSetups ?? {}), [name]: { ...setup, savedSetupName: name } },
      }),
      true
    );
    setSetupName('');
    setStatus(`Saved page setup "${name}".`);
  };

  const handleExportPdf = () => {
    try {
      const prepared = evaluatePaperSheetFields(doc).doc;
      const pdfBytes = generateVectorPdf(prepared, setup);
      const base = (doc.metadata.filename || 'drawing').replace(/\.[^.]+$/, '');
      triggerDownloadBlob(new Uint8Array(pdfBytes), `${base}_${activeLayout.name}.pdf`, 'application/pdf');
      setStatus(`Exported ${activeLayout.name} vector PDF.`);
    } catch (err) {
      setStatus(`PDF export error: ${err instanceof Error ? err.message : 'failed'}`);
    }
  };

  const handleExportMultiPdf = () => {
    try {
      const prepared = evaluatePaperSheetFields(doc).doc;
      const paperLayouts = prepared.layouts.filter((l) => !l.isModel);
      const checked = paperLayouts.filter((l) => checkedSheetIds.has(l.id));
      const targets = checked.length > 0 ? checked : paperLayouts.length > 0 ? paperLayouts : prepared.layouts;
      const layoutIds = targets.map((l) => l.id);
      const pdfBytes = generateMultiLayoutVectorPdf(prepared, setup, layoutIds);
      const base = (doc.metadata.filename || 'drawing').replace(/\.[^.]+$/, '');
      triggerDownloadBlob(new Uint8Array(pdfBytes), `${base}_book.pdf`, 'application/pdf');
      setStatus(`Exported PDF book (${layoutIds.length} sheet${layoutIds.length === 1 ? '' : 's'}).`);
    } catch (err) {
      setStatus(`Batch PDF error: ${err instanceof Error ? err.message : 'failed'}`);
    }
  };

  const handleExportPlotBookHtml = () => {
    const manifest = generateBatchPlotBookHtml(doc);
    const base = (doc.metadata.filename || 'drawing').replace(/\.[^.]+$/, '');
    triggerDownloadBlob(manifest, `${base}_plot_book.html`, 'text/html');
    setStatus('Downloaded Batch Plot Book HTML.');
  };

  const handleInsertSheetIndex = () => {
    const activePaper = doc.layouts.find((l) => l.id === activeLayout.id && !l.isModel);
    const tableEnt = buildSheetIndexTableEntity(doc, {
      position: activePaper ? { x: 18, y: activePaper.orientation === 'portrait' ? 240 : 180 } : { x: 0, y: 0 },
      layerId: doc.activeLayerId || '0',
      scale: activePaper ? 0.65 : 1,
    });
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: [...prev.entities, tableEnt],
      }),
      true
    );
    setStatus(`Inserted Sheet Index table (${Math.max(1, tableEnt.rows - 2)} sheets).`);
  };

  const handleSyncSheetIndex = () => {
    let updatedCount = 0;
    let updatedTexts = 0;
    onUpdateDocument((prev) => {
      const refreshedLayouts = refreshSheetTitleBlockLabels(prev.layouts);
      const synced = syncSheetIndexTables({ ...prev, layouts: refreshedLayouts });
      const fielded = evaluatePaperSheetFields(synced.doc);
      updatedCount = synced.updatedTables;
      updatedTexts = fielded.updatedTexts;
      return fielded.doc;
    }, true);
    const notes: string[] = [];
    if (updatedCount > 0) notes.push(`${updatedCount} index table(s)`);
    if (updatedTexts > 0) notes.push(`${updatedTexts} field text(s)`);
    setStatus(
      notes.length > 0
        ? `Synced ${notes.join(' + ')} and title-block labels.`
        : 'Refreshed title-block labels (no index tables or field tokens found).'
    );
  };

  const handleExportETransmit = async () => {
    try {
      const pkg = await buildETransmitPackageCompressed(doc, etOpts);
      triggerDownloadBlob(new Uint8Array(pkg.zipBytes), pkg.filename, 'application/zip');
      const kb = (pkg.zipBytes.byteLength / 1024).toFixed(1);
      const extras: string[] = [];
      if (pkg.manifest.bundledPdf) extras.push('PDF book');
      if (pkg.manifest.bundledFonts.length > 0) extras.push(`${pkg.manifest.bundledFonts.length} font(s)`);
      const extraNote = extras.length > 0 ? ` · ${extras.join(' + ')}` : '';
      setStatus(
        `Exported ${pkg.filename} (${kb} KB${pkg.compressed ? ' zip' : ''}, ${pkg.fileCount} files${extraNote}).`
      );
    } catch (err) {
      setStatus(`E-Transmit error: ${err instanceof Error ? err.message : 'failed'}`);
    }
  };

  const importETransmitFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const restored = await importETransmitPackageAuto(new Uint8Array(buf));
      onUpdateDocument(() => restored.doc, true);
      setGlobalLib(loadGlobalPlotStyleLibrary());
      setCheckedSheetIds(new Set(restored.doc.layouts.filter((l) => !l.isModel).map((l) => l.id)));
      const parts: string[] = [`${restored.doc.entities.length} objs`];
      if (restored.restoredFonts.length > 0) parts.push(`${restored.restoredFonts.length} font(s)`);
      if (restored.restoredPlotStyles.length > 0) parts.push(`${restored.restoredPlotStyles.length} plot style(s)`);
      setStatus(`Restored E-Transmit "${file.name}" (${parts.join(', ')}).`);
    } catch (err) {
      setStatus(`E-Transmit import error: ${err instanceof Error ? err.message : 'invalid ZIP'}`);
    }
  };

  const handleImportETransmit = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await importETransmitFile(file);
  };

  const handleInsertSheetFieldToken = (token: string) => {
    const activePaper = doc.layouts.find((l) => l.id === activeLayout.id && !l.isModel);
    if (!activePaper) {
      navigator.clipboard?.writeText(token).catch(() => {});
      setStatus(`Copied field token "${token}" — switch to a paper sheet to place it.`);
      return;
    }
    const offset = ((activePaper.paperEntities?.length || 0) % 6) * 8;
    const textEnt = {
      id: createId('sft'),
      type: 'text' as const,
      layerId: doc.activeLayerId || '0',
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
      position: { x: 20, y: 20 + offset },
      height: 4,
      text: token,
      rotation: 0,
      align: 'left' as const,
      styleId: doc.textStyles?.[0]?.id || 'txt_standard',
    };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === activePaper.id
            ? { ...l, paperEntities: [...(l.paperEntities || []), textEnt] }
            : l
        ),
      }),
      true
    );
    setStatus(`Inserted ${token} on "${activePaper.name}" — press Sync to evaluate.`);
  };

  const paperDim = PAPER_DIMENSIONS_MM[setup.paperSize] || PAPER_DIMENSIONS_MM.A3;

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmPlotIcon size={13} className="text-[var(--cm-cyan)]" />
          Print Manager
        </span>
        <button type="button" onClick={onOpenPlot} className={btnGhostCls}>
          Plot Dialog
        </button>
      </div>

      <PanelSection title="Layouts & Sheets" badge={doc.layouts.length}>
        <div className="flex items-center justify-between gap-1 text-[9.5px] text-[var(--cm-text-subtle)] px-0.5">
          <span>Batch PDF selection:</span>
          <span className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setCheckedSheetIds(new Set(doc.layouts.filter((l) => !l.isModel).map((l) => l.id)))
              }
              className="px-1.5 py-0.5 rounded border border-[var(--cm-border)] hover:text-[var(--cm-cyan)]"
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setCheckedSheetIds(new Set())}
              className="px-1.5 py-0.5 rounded border border-[var(--cm-border)] hover:text-[var(--cm-cyan)]"
            >
              None
            </button>
          </span>
        </div>
        <div className="space-y-1 max-h-32 overflow-y-auto">
          {doc.layouts.map((lay, idx) => {
            const canMoveUp = !lay.isModel && idx > 0 && !doc.layouts[idx - 1].isModel;
            const canMoveDown = !lay.isModel && idx < doc.layouts.length - 1;
            const moveLayout = (delta: number) => {
              onUpdateDocument((prev) => {
                const next = [...prev.layouts];
                const target = idx + delta;
                if (target < 0 || target >= next.length) return prev;
                [next[idx], next[target]] = [next[target], next[idx]];
                const relabeled = refreshSheetTitleBlockLabels(next);
                const synced = syncSheetIndexTables({ ...prev, layouts: relabeled });
                return evaluatePaperSheetFields(synced.doc).doc;
              }, true);
            };
            const duplicateLayout = () => {
              const newId = createId('lay');
              onUpdateDocument((prev) => {
                const clone: LayoutTab = {
                  ...lay,
                  id: newId,
                  name: `${lay.name} Copy`,
                  viewports: lay.viewports.map((vp) => ({ ...vp, id: createId('vp') })),
                  paperEntities: (lay.paperEntities || []).map((pe) => ({ ...pe, id: createId(pe.type) })),
                  titleBlock: { ...lay.titleBlock },
                  pageSetup: lay.pageSetup ? { ...lay.pageSetup } : undefined,
                };
                const next = [...prev.layouts];
                next.splice(idx + 1, 0, clone);
                const relabeled = refreshSheetTitleBlockLabels(next);
                const synced = syncSheetIndexTables({ ...prev, layouts: relabeled });
                return evaluatePaperSheetFields(synced.doc).doc;
              }, true);
              setCheckedSheetIds((prev) => {
                const next = new Set(prev);
                next.add(newId);
                return next;
              });
              onSwitchLayout(newId);
              setStatus(`Duplicated "${lay.name}".`);
            };
            return (
              <div
                key={lay.id}
                className={`w-full px-1.5 py-1 rounded border text-[11px] flex items-center justify-between gap-1 ${
                  lay.id === activeLayout.id
                    ? 'border-[var(--cm-cyan)]/60 bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] font-semibold'
                    : 'border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
                }`}
              >
                {!lay.isModel && (
                  <input
                    type="checkbox"
                    checked={checkedSheetIds.has(lay.id)}
                    onChange={(e) => {
                      setCheckedSheetIds((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.add(lay.id);
                        else next.delete(lay.id);
                        return next;
                      });
                    }}
                    title="Include sheet in Multi-Sheet PDF export"
                    className="w-3 h-3 shrink-0 cursor-pointer accent-[var(--cm-accent)]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => onSwitchLayout(lay.id)}
                  className="flex-1 min-w-0 text-left flex items-center justify-between gap-1.5"
                >
                  <span className="truncate">{lay.name}</span>
                  <span className="text-[9.5px] font-mono-cad opacity-75 shrink-0">
                    {lay.isModel ? 'MODEL' : `${lay.paperSize} ${lay.orientation[0].toUpperCase()}`}
                  </span>
                </button>
                {!lay.isModel && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={duplicateLayout}
                      className="w-4 h-4 rounded border border-[var(--cm-border)] text-[9px] leading-none hover:text-[var(--cm-cyan)]"
                      title="Duplicate layout"
                    >
                      ⧉
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveUp}
                      onClick={() => moveLayout(-1)}
                      className="w-4 h-4 rounded border border-[var(--cm-border)] text-[9px] leading-none disabled:opacity-30"
                      title="Move sheet up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveDown}
                      onClick={() => moveLayout(1)}
                      className="w-4 h-4 rounded border border-[var(--cm-border)] text-[9px] leading-none disabled:opacity-30"
                      title="Move sheet down"
                    >
                      ↓
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={handleAddLayout} className={`${btnGhostCls} flex-1 flex items-center justify-center gap-1`}>
            <CmPlusIcon size={11} /> New Paper Layout
          </button>
          <button
            type="button"
            onClick={() => {
              const paperIds = doc.layouts.filter((l) => !l.isModel).map((l) => l.id);
              if (paperIds.length === 0) return;
              let syncedTables = 0;
              onUpdateDocument(
                (prev) => {
                  const relabeled = refreshSheetTitleBlockLabels(prev.layouts, { updateDrawingNo: true });
                  const synced = syncSheetIndexTables({ ...prev, layouts: relabeled });
                  syncedTables = synced.updatedTables;
                  return evaluatePaperSheetFields(synced.doc).doc;
                },
                true
              );
              const syncNote = syncedTables > 0 ? ` & synced ${syncedTables} index table(s)` : '';
              setStatus(`Auto-numbered ${paperIds.length} paper sheet(s) (A-101…A-${100 + paperIds.length})${syncNote}.`);
            }}
            className={`${btnGhostCls} shrink-0`}
            title="Auto-number paper layout title blocks (A-101, A-102, ...) and sync Sheet Index"
          >
            Auto-#
          </button>
          <button
            type="button"
            onClick={handleInsertSheetIndex}
            className={`${btnGhostCls} shrink-0`}
            title="Insert auto-populated Sheet Index table into the active drawing"
          >
            Index
          </button>
          <button
            type="button"
            onClick={handleSyncSheetIndex}
            className={`${btnGhostCls} shrink-0`}
            title="Refresh existing Sheet Index tables, Sheet i of N labels, and field tokens"
          >
            Sync
          </button>
        </div>
        <div className="pt-1 border-t border-[var(--cm-border)] space-y-1">
          <div className="text-[9px] uppercase tracking-wide text-[var(--cm-text-subtle)]">
            Insert Sheet Field Token
          </div>
          <div className="flex flex-wrap gap-1">
            {[
              '%SheetNo%',
              '%SheetName%',
              '%SheetScale%',
              '%SheetRev%',
              '%SheetIndex%/%SheetCount%',
              '%Date%',
            ].map((tok) => (
              <button
                key={tok}
                type="button"
                onClick={() => handleInsertSheetFieldToken(tok)}
                className="px-1.5 py-0.5 rounded border border-[var(--cm-border)] cm-surface-solid text-[9px] font-mono-cad text-[var(--cm-text-muted)] hover:text-[var(--cm-cyan)]"
                title={`Place ${tok} on active paper sheet (click Sync to evaluate)`}
              >
                {tok}
              </button>
            ))}
          </div>
        </div>
      </PanelSection>

      <PanelSection title={`Page Setup (${paperDim.width}×${paperDim.height}mm)`}>
        <FieldRow label="Paper Size">
          <select
            value={setup.paperSize}
            onChange={(e) => patchSetup({ paperSize: e.target.value as PaperSizeName })}
            className={inputCls}
          >
            {PAPER_SIZE_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </FieldRow>
        <FieldRow label="Orientation">
          <select
            value={setup.orientation}
            onChange={(e) => patchSetup({ orientation: e.target.value as 'landscape' | 'portrait' })}
            className={inputCls}
          >
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
        </FieldRow>
        <FieldRow label="Plot Area">
          <select
            value={setup.plotArea}
            onChange={(e) => patchSetup({ plotArea: e.target.value as PageSetup['plotArea'] })}
            className={inputCls}
          >
            <option value="extents">Extents</option>
            <option value="display">Display</option>
            <option value="layout">Layout</option>
            <option value="limits">Limits</option>
          </select>
        </FieldRow>
        <FieldRow label="Scale">
          <select
            value={setup.scaleMode === 'fit' ? 'fit' : String(setup.customScale)}
            onChange={(e) => {
              if (e.target.value === 'fit') {
                patchSetup({ scaleMode: 'fit' });
              } else {
                patchSetup({ scaleMode: 'custom', customScale: Number(e.target.value) || 1 });
              }
            }}
            className={inputCls}
          >
            <option value="fit">Fit to Paper</option>
            {PLOT_SCALE_PRESETS.map((sc) => (
              <option key={sc.label} value={String(sc.mmPerUnit)}>{sc.label}</option>
            ))}
          </select>
        </FieldRow>
        <FieldRow label="Plot Style">
          <select
            value={setup.plotStyleTable || 'acad'}
            onChange={(e) =>
              patchSetup({
                plotStyleTable: e.target.value as PlotStyleTableId,
                colorMode: e.target.value === 'monochrome' ? 'monochrome' : 'color',
              })
            }
            className={inputCls}
          >
            {PLOT_STYLE_TABLE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </FieldRow>
        <div className="flex items-center justify-between gap-1.5">
          <input
            ref={ctbInputRef}
            type="file"
            accept=".ctb,.stb,.json,.csv,.txt"
            className="hidden"
            onChange={handleLoadCtbFile}
          />
          <button
            type="button"
            onClick={() => ctbInputRef.current?.click()}
            className={`${btnGhostCls} flex-1`}
          >
            Load .CTB / .STB…
          </button>
          <button
            type="button"
            onClick={() => setShowPenEditor((v) => !v)}
            className={`${btnGhostCls} shrink-0`}
            title="Open Plot Style Pen Editor"
          >
            {showPenEditor ? 'Hide Editor' : `Edit Pens (${activePenKeys.length})`}
          </button>
        </div>
        {setup.plotStyleFile && (
          <div className="text-[9.5px] font-mono-cad text-[var(--cm-cyan)] truncate" title={setup.plotStyleFile}>
            Active: {setup.plotStyleFile}
          </div>
        )}
        {showPenEditor && (
          <div className="rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] p-1.5 space-y-1.5">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newPenKey}
                onChange={(e) => setNewPenKey(e.target.value)}
                placeholder="ACI (1-255) or Style"
                className={`${inputCls} flex-1 min-w-0`}
              />
              <button
                type="button"
                onClick={() => {
                  const k = newPenKey.trim();
                  if (!k) return;
                  if (!activePenMap[k]) {
                    updatePenRule(k, { color: '#000000', lineweight: 0.25, screening: 100 });
                  }
                }}
                className={btnGhostCls}
              >
                + Pen
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1">
              {activePenKeys.length === 0 ? (
                <div className="text-[10px] text-[var(--cm-text-subtle)] py-1 text-center">
                  No custom pen overrides yet. Click “+ Pen” or load a .CTB/.STB file.
                </div>
              ) : (
                activePenKeys.map((k) => {
                  const r = activePenMap[k];
                  return (
                    <div key={k} className="flex items-center gap-1 text-[10px]">
                      <span className="font-mono-cad w-10 truncate text-[var(--cm-text)]" title={k}>
                        {k}
                      </span>
                      <input
                        type="color"
                        value={r.color && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#000000'}
                        onChange={(e) => updatePenRule(k, { color: e.target.value })}
                        className="w-5 h-5 rounded border border-[var(--cm-border)] bg-transparent cursor-pointer shrink-0"
                        title="Plot color"
                      />
                      <input
                        type="number"
                        step="0.05"
                        min="0"
                        max="2.11"
                        value={r.lineweight ?? 0.25}
                        onChange={(e) => updatePenRule(k, { lineweight: Number(e.target.value) })}
                        className={`${inputCls} w-14 text-right`}
                        title="Lineweight (mm)"
                      />
                      <input
                        type="number"
                        step="5"
                        min="0"
                        max="100"
                        value={r.screening ?? 100}
                        onChange={(e) => updatePenRule(k, { screening: Number(e.target.value) })}
                        className={`${inputCls} w-12 text-right`}
                        title="Screening (%)"
                      />
                      <button
                        type="button"
                        onClick={() => removePenRule(k)}
                        className="px-1 text-[var(--cm-text-subtle)] hover:text-rose-400"
                        title="Remove pen rule"
                      >
                        ×
                      </button>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex items-center gap-1 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const nextLib = saveGlobalPlotStylePreset(activeStyleFile, activePenMap);
                  setGlobalLib(nextLib);
                  setStatus(`Saved "${activeStyleFile}" to global Plot Style library.`);
                }}
                className={`${btnGhostCls} flex-1`}
                title="Save this plot style table globally for all drawings"
              >
                Save Global
              </button>
              <button type="button" onClick={exportActivePlotStyleJson} className={`${btnGhostCls} flex-1`}>
                Export JSON
              </button>
              <button type="button" onClick={exportActivePlotStyleCsv} className={`${btnGhostCls} flex-1`}>
                Export CSV
              </button>
            </div>
            {Object.keys(globalLib).length > 0 && (
              <div className="pt-1 border-t border-[var(--cm-border)] space-y-1">
                <div className="text-[9px] text-[var(--cm-text-subtle)] uppercase tracking-wide">
                  Global Library ({Object.keys(globalLib).length})
                </div>
                <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                  {Object.keys(globalLib).map((presetName) => (
                    <span
                      key={presetName}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--cm-border)] cm-surface-solid text-[9.5px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const pens = globalLib[presetName];
                          onUpdateDocument(
                            (prev) => ({
                              ...prev,
                              customPlotStyles: {
                                ...(prev.customPlotStyles || {}),
                                [presetName]: pens,
                              },
                              layouts: prev.layouts.map((l) =>
                                l.id === activeLayout.id
                                  ? {
                                      ...l,
                                      pageSetup: {
                                        ...setup,
                                        plotStyleFile: presetName,
                                        plotWithStyles: true,
                                      },
                                    }
                                  : l
                              ),
                            }),
                            true
                          );
                          setStatus(`Loaded global preset "${presetName}".`);
                        }}
                        className="hover:text-[var(--cm-cyan)] truncate max-w-[110px]"
                        title={`Apply "${presetName}"`}
                      >
                        {presetName}
                      </button>
                      <button
                        type="button"
                        onClick={() => setGlobalLib(deleteGlobalPlotStylePreset(presetName))}
                        className="text-[var(--cm-text-subtle)] hover:text-rose-400"
                        title={`Delete "${presetName}" from global library`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        <FieldRow label="Quality">
          <select
            value={setup.quality || 'normal'}
            onChange={(e) => patchSetup({ quality: e.target.value as PlotQuality })}
            className={inputCls}
          >
            <option value="draft">Draft (150 DPI)</option>
            <option value="normal">Normal (300 DPI)</option>
            <option value="presentation">High (600 DPI)</option>
            <option value="maximum">Max (1200 DPI)</option>
          </select>
        </FieldRow>
        <div className="flex items-center gap-3 text-[10.5px] text-[var(--cm-text-muted)]">
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={setup.useLineweights}
              onChange={(e) => patchSetup({ useLineweights: e.target.checked })}
            />
            Lineweights
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={Boolean(setup.centerPlot ?? true)}
              onChange={(e) => patchSetup({ centerPlot: e.target.checked })}
            />
            Center
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={Boolean(setup.plotStampOn)}
              onChange={(e) => patchSetup({ plotStampOn: e.target.checked })}
            />
            Stamp
          </label>
        </div>

        <div className="flex items-center gap-1 pt-1">
          <input
            type="text"
            value={setupName}
            onChange={(e) => setSetupName(e.target.value)}
            placeholder="Save setup preset..."
            className={inputCls}
          />
          <button type="button" onClick={handleSaveSetupPreset} className={btnGhostCls}>
            Save
          </button>
        </div>
        {Object.keys(doc.savedPageSetups ?? {}).length > 0 && (
          <div className="flex flex-wrap gap-1">
            {Object.entries(doc.savedPageSetups ?? {}).map(([name, preset]) => (
              <button
                key={name}
                type="button"
                onClick={() => patchSetup(preset)}
                className="px-1.5 py-0.5 rounded bg-[var(--cm-surface-hover)] border border-[var(--cm-border)] text-[9.5px] text-[var(--cm-cyan)]"
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </PanelSection>

      <div className="space-y-1.5">
        <button type="button" onClick={handleExportPdf} className={`${btnPrimaryCls} w-full`}>
          Export Current Sheet PDF
        </button>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={handleExportMultiPdf}
            className={btnGhostCls}
            title="Export checked paper sheets (or all sheets if none checked) into a bookmarked PDF"
          >
            Publish PDF ({doc.layouts.filter((l) => !l.isModel && checkedSheetIds.has(l.id)).length || doc.layouts.filter((l) => !l.isModel).length || 1})
          </button>
          <button type="button" onClick={handleExportPlotBookHtml} className={btnGhostCls}>
            Batch Plot Book
          </button>
        </div>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!etDropActive) setEtDropActive(true);
          }}
          onDragLeave={() => setEtDropActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setEtDropActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file && file.name.toLowerCase().endsWith('.zip')) {
              void importETransmitFile(file);
            } else if (file) {
              setStatus('Drop a .zip E-Transmit package to restore.');
            }
          }}
          className={`p-1.5 rounded border space-y-1 transition-colors ${
            etDropActive
              ? 'border-[var(--cm-cyan)] bg-[var(--cm-accent-soft)]'
              : 'border-[var(--cm-border)] bg-[var(--cm-surface-muted)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[9.5px] font-semibold uppercase tracking-wide text-[var(--cm-text-subtle)]">
            <span>E-Transmit Package (.zip)</span>
            <span className="font-mono-cad normal-case text-[9px] text-[var(--cm-cyan)]">
              ~{(etPreview.estimatedZipBytes / 1024).toFixed(1)} KB
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-[var(--cm-text-muted)]">
            {(
              [
                ['includeDxf', 'DXF Copy'],
                ['includePdf', 'PDF Book'],
                ['includeFonts', 'Font Files'],
                ['includePlotStyles', 'Plot Styles'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={etOpts[key]}
                  onChange={(e) => setEtOpts((prev) => ({ ...prev, [key]: e.target.checked }))}
                  className="w-3 h-3 accent-[var(--cm-accent)]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="rounded border border-[var(--cm-border)] cm-surface-solid px-1.5 py-1 max-h-20 overflow-y-auto space-y-0.5">
            {etPreview.items.map((it) => (
              <div key={it.name} className="flex items-center justify-between gap-1.5 text-[9px] font-mono-cad text-[var(--cm-text-muted)]">
                <span className="truncate">{it.name}</span>
                <span className="shrink-0 opacity-70">{(it.rawBytes / 1024).toFixed(1)}K</span>
              </div>
            ))}
          </div>
          <div className="text-[8.5px] text-[var(--cm-text-subtle)] text-center">
            {etDropActive ? 'Drop .zip here to restore' : 'Tip: drag & drop an E-Transmit .zip here to open'}
          </div>
          <div className="grid grid-cols-2 gap-1 pt-0.5">
            <button
              type="button"
              onClick={handleExportETransmit}
              className={btnGhostCls}
              title="Bundle selected components into a downloadable ZIP archive"
            >
              Export .zip
            </button>
            <input
              ref={etransmitInputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={handleImportETransmit}
            />
            <button
              type="button"
              onClick={() => etransmitInputRef.current?.click()}
              className={btnGhostCls}
              title="Restore drawing, custom font binaries, and plot styles from an E-Transmit ZIP"
            >
              Open .zip…
            </button>
          </div>
        </div>
        {status && <div className="text-[10px] text-[var(--cm-cyan)] px-1">{status}</div>}
      </div>
    </div>
  );
};

/* ── 9. OPTIONAL: 3D ENGINEERING PANEL ───────────────────────────────────── */

type CivilTabId = 'align' | 'profile' | 'points' | 'surface' | 'labels' | 'more';

export const StudioCivil3DEngineeringPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
}) => {
  const [tab, setTab] = useState<CivilTabId>('align');
  const [status, setStatus] = useState<string | null>(null);
  const [ptE, setPtE] = useState('100');
  const [ptN, setPtN] = useState('100');
  const [ptZ, setPtZ] = useState('25.5');
  const [ptCode, setPtCode] = useState('EG');

  const alignments = doc.civilAlignments ?? [];
  const profiles = doc.civilProfiles ?? [];
  const cogoPoints = doc.cogoPoints ?? [];
  const world: Civil3DWorldSettings = doc.settings.civil3dWorld ?? {
    showTerrainSurface: true,
    showCorridor3d: true,
    showCogoStakes3d: true,
    surfaceStyle: 'shaded_contours',
    verticalExaggeration: 2,
    contourInterval: 1,
    corridorWidth: 12,
    roadbedDepth: 0.8,
    cutSlopeRatio: 1.5,
    fillSlopeRatio: 2,
    designDatumElev: 0,
  };

  const patchWorld = (patch: Partial<Civil3DWorldSettings>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          civil3dWorld: { ...world, ...patch },
        },
      }),
      false
    );
  };

  const handleCreateAlignment = () => {
    const selectedPoly = doc.entities.find((e) => selectedIds.has(e.id) && e.type === 'polyline');
    const center = getSafeWorldCenter(doc);
    const pis =
      selectedPoly && selectedPoly.type === 'polyline' && selectedPoly.points.length >= 2
        ? selectedPoly.points.map((p, idx, arr) => ({
            x: p.x,
            y: p.y,
            radius: idx === 0 || idx === arr.length - 1 ? 0 : 120,
            spiralLength: idx === 0 || idx === arr.length - 1 ? 0 : 25,
          }))
        : [
            { x: center.x - 100, y: center.y - 40, radius: 0, spiralLength: 0 },
            { x: center.x, y: center.y + 30, radius: 120, spiralLength: 25 },
            { x: center.x + 120, y: center.y - 20, radius: 0, spiralLength: 0 },
          ];
    const next: HorizontalAlignmentData = {
      id: createId('align'),
      name: `Alignment ${alignments.length + 1}`,
      startChainage: 0,
      stationInterval: 20,
      designSpeedKmh: 80,
      gaugeMm: 1435,
      maxCantMm: 130,
      pis,
      createdAt: new Date().toISOString(),
    };
    onUpdateDocument(
      (prev) => ({
        ...prev,
        civilAlignments: [...(prev.civilAlignments ?? []), next],
      }),
      true
    );
    setStatus(`Created "${next.name}" (${pis.length} PIs).`);
  };

  const handleDrawAlignment = (al: HorizontalAlignmentData) => {
    onUpdateDocument((prev) => {
      const { doc: d1, layerId } = ensureLayer(prev, 'CIVIL-ALIGNMENT', '#22d3ee');
      const ent: CadEntity = {
        id: createId('ent'),
        type: 'polyline',
        layerId,
        color: '#22d3ee',
        linetype: 'Center',
        lineweight: 0.35,
        transparency: 0,
        points: al.pis.map((p) => ({ x: p.x, y: p.y })),
        closed: false,
      };
      return { ...d1, entities: [...d1.entities, ent] };
    }, true);
    setStatus(`Drew alignment "${al.name}" on canvas.`);
  };

  const handleCreateProfile = (alId: string) => {
    const al = alignments.find((a) => a.id === alId);
    if (!al) return;
    const prof = createDefaultDesignProfile(doc, alId);
    if (!prof) {
      setStatus('Need 3D points or valid alignment to create profile.');
      return;
    }
    onUpdateDocument(
      (prev) => ({
        ...prev,
        civilProfiles: [...(prev.civilProfiles ?? []), prof],
      }),
      true
    );
    setStatus(`Created design profile "${prof.name}".`);
  };

  const handleAddCogoPoint = () => {
    const pt: CogoPointEntry = {
      id: createId('cogo'),
      pointNumber: cogoPoints.length + 1,
      easting: Number(ptE) || 0,
      northing: Number(ptN) || 0,
      elevation: Number(ptZ) || 0,
      code: ptCode.trim() || 'PT',
    };
    onUpdateDocument((prev) => ({ ...prev, cogoPoints: [...(prev.cogoPoints ?? []), pt] }), true);
    setStatus(`Added 3D point #${pt.pointNumber}.`);
  };

  const handleSeedSurveyPoints = () => {
    const base = getSafeWorldCenter(doc);
    const pts: CogoPointEntry[] = [];
    let num = cogoPoints.length + 1;
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        pts.push({
          id: createId('cogo'),
          pointNumber: num++,
          easting: Math.round((base.x + c * 40) * 10) / 10,
          northing: Math.round((base.y + r * 40) * 10) / 10,
          elevation: Math.round((20 + Math.sin(c * 0.7) * 3 + Math.cos(r * 0.8) * 2.5) * 100) / 100,
          code: 'EG',
        });
      }
    }
    onUpdateDocument((prev) => ({ ...prev, cogoPoints: [...(prev.cogoPoints ?? []), ...pts] }), true);
    setStatus(`Added ${pts.length} survey grid points.`);
  };

  const handlePlaceCogoOnCanvas = () => {
    if (cogoPoints.length === 0) {
      setStatus('Add 3D points first.');
      return;
    }
    onUpdateDocument((prev) => {
      const { doc: d1, layerId } = ensureLayer(prev, 'CIVIL-POINTS', '#34d399');
      const newEnts: CadEntity[] = cogoPoints.map((p) => ({
        id: createId('ent'),
        type: 'point',
        layerId,
        color: '#34d399',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        position: { x: p.easting, y: p.northing },
        elevation: p.elevation,
      }));
      return { ...d1, entities: [...d1.entities, ...newEnts] };
    }, true);
    setStatus(`Placed ${cogoPoints.length} point entities.`);
  };

  const handleDrawTinSurface = () => {
    const tin = buildDelaunayTin(cogoPoints);
    if (tin.triangles.length === 0) {
      setStatus('Need at least 3 COGO points to build surface.');
      return;
    }
    onUpdateDocument((prev) => {
      const { doc: d1, layerId } = ensureLayer(prev, 'CIVIL-SURFACE-TIN', '#64748b');
      const triEnts: CadEntity[] = tin.triangles.slice(0, 120).map((t) => ({
        id: createId('ent'),
        type: 'polyline',
        layerId,
        color: '#64748b',
        linetype: 'Continuous',
        lineweight: 0.13,
        transparency: 35,
        points: [
          { x: tin.vertices[t[0]].x, y: tin.vertices[t[0]].y },
          { x: tin.vertices[t[1]].x, y: tin.vertices[t[1]].y },
          { x: tin.vertices[t[2]].x, y: tin.vertices[t[2]].y },
        ],
        closed: true,
      }));
      return { ...d1, entities: [...d1.entities, ...triEnts] };
    }, true);
    setStatus(`Drew ${Math.min(120, tin.triangles.length)} TIN surface triangles.`);
  };

  const handleAutoLabelStations = () => {
    const al = alignments[0];
    if (!al || al.pis.length < 2) {
      setStatus('Create an alignment first.');
      return;
    }
    onUpdateDocument((prev) => {
      const { doc: d1, layerId } = ensureLayer(prev, 'AUTO-LABELS', '#fbbf24');
      const labels: TextEntity[] = [];
      let chain = al.startChainage;
      for (let i = 0; i < al.pis.length - 1; i++) {
        const a = al.pis[i];
        const b = al.pis[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        const step = Math.max(5, al.stationInterval || 20);
        for (let s = 0; s <= segLen; s += step) {
          const t = segLen > 0 ? s / segLen : 0;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t;
          const ch = chain + s;
          const km = Math.floor(ch / 1000);
          const m = Math.round(ch % 1000).toString().padStart(3, '0');
          labels.push({
            id: createId('lbl'),
            type: 'text',
            layerId,
            color: '#fbbf24',
            linetype: 'BYLAYER',
            lineweight: -1,
            transparency: 0,
            position: { x, y: y + 3 },
            text: `${km}+${m}`,
            height: 2.5,
            rotation: 0,
            align: 'center',
            styleId: prev.activeTextStyleId,
          });
        }
        chain += segLen;
      }
      return { ...d1, entities: [...d1.entities, ...labels] };
    }, true);
    setStatus('Generated automatic station labels.');
  };

  const handleAutoLabelPointElevs = () => {
    if (cogoPoints.length === 0) {
      setStatus('Add 3D points first.');
      return;
    }
    onUpdateDocument((prev) => {
      const { doc: d1, layerId } = ensureLayer(prev, 'AUTO-LABELS', '#34d399');
      const labels: TextEntity[] = cogoPoints.map((p) => ({
        id: createId('lbl'),
        type: 'text',
        layerId,
        color: '#34d399',
        linetype: 'BYLAYER',
        lineweight: -1,
        transparency: 0,
        position: { x: p.easting + 2, y: p.northing + 2 },
        text: `P${p.pointNumber} Z=${p.elevation.toFixed(2)} ${p.code}`,
        height: 2.2,
        rotation: 0,
        align: 'left',
        styleId: prev.activeTextStyleId,
      }));
      return { ...d1, entities: [...d1.entities, ...labels] };
    }, true);
    setStatus(`Labeled ${cogoPoints.length} 3D point elevations.`);
  };

  const handleAutoLabelSegments = () => {
    const targets = doc.entities.filter(
      (e) => (selectedIds.size === 0 || selectedIds.has(e.id)) && (e.type === 'line' || e.type === 'polyline')
    );
    if (targets.length === 0) {
      setStatus('Select lines or polylines to label.');
      return;
    }
    onUpdateDocument((prev) => {
      const { doc: d1, layerId } = ensureLayer(prev, 'AUTO-LABELS', '#38bdf8');
      const labels: TextEntity[] = [];
      for (const e of targets.slice(0, 60)) {
        if (e.type === 'line') {
          const len = Math.hypot(e.p2.x - e.p1.x, e.p2.y - e.p1.y);
          const ang = (Math.atan2(e.p2.y - e.p1.y, e.p2.x - e.p1.x) * 180) / Math.PI;
          labels.push({
            id: createId('lbl'),
            type: 'text',
            layerId,
            color: '#38bdf8',
            linetype: 'BYLAYER',
            lineweight: -1,
            transparency: 0,
            position: { x: (e.p1.x + e.p2.x) / 2, y: (e.p1.y + e.p2.y) / 2 + 2 },
            text: `${len.toFixed(2)}${prev.settings.units}`,
            height: 2.2,
            rotation: ang > 90 || ang < -90 ? ang + 180 : ang,
            align: 'center',
            styleId: prev.activeTextStyleId,
          });
        } else if (e.type === 'polyline') {
          for (let i = 0; i < e.points.length - 1; i++) {
            const p1 = e.points[i];
            const p2 = e.points[i + 1];
            const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            labels.push({
              id: createId('lbl'),
              type: 'text',
              layerId,
              color: '#38bdf8',
              linetype: 'BYLAYER',
              lineweight: -1,
              transparency: 0,
              position: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 + 2 },
              text: `${len.toFixed(2)}`,
              height: 2.0,
              rotation: 0,
              align: 'center',
              styleId: prev.activeTextStyleId,
            });
          }
        }
      }
      return { ...d1, entities: [...d1.entities, ...labels] };
    }, true);
    setStatus('Added automatic segment length labels.');
  };

  const handleClearAutoLabels = () => {
    onUpdateDocument((prev) => {
      const labelLayerIds = new Set(
        prev.layers.filter((l) => l.name.toUpperCase() === 'AUTO-LABELS').map((l) => l.id)
      );
      return {
        ...prev,
        entities: prev.entities.filter((e) => !labelLayerIds.has(e.layerId)),
      };
    }, true);
    setStatus('Cleared AUTO-LABELS layer.');
  };

  const elevBands = useMemo(() => computeElevationBands(cogoPoints, 4), [cogoPoints]);
  const tinStats = useMemo(() => buildDelaunayTin(cogoPoints), [cogoPoints]);

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmCivil3DEngineeringIcon size={13} className="text-[var(--cm-cyan)]" />
          3D Engineering
        </span>
        <button type="button" onClick={() => onOpenCivilStudio('objects')} className={btnGhostCls}>
          Full Studio
        </button>
      </div>

      <div className="grid grid-cols-6 gap-0.5 p-0.5 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)]">
        {([
          ['align', 'Align'],
          ['profile', 'Prof'],
          ['points', '3D Pt'],
          ['surface', 'Surf'],
          ['labels', 'Label'],
          ['more', 'More'],
        ] as Array<[CivilTabId, string]>).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`h-6 rounded text-[9.5px] font-semibold transition ${
              tab === id
                ? 'bg-[var(--cm-accent)] text-[#031318]'
                : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {status && <div className="text-[10px] text-[var(--cm-cyan)] px-1">{status}</div>}

      {tab === 'align' && (
        <PanelSection title="Alignment Design" badge={alignments.length}>
          <button type="button" onClick={handleCreateAlignment} className={`${btnPrimaryCls} w-full`}>
            + New Alignment {selectedIds.size > 0 ? '(From Selection)' : '(Sample)'}
          </button>
          {alignments.length === 0 ? (
            <div className="text-[10.5px] text-[var(--cm-text-subtle)] text-center py-2">
              No alignments yet. Select a polyline or click New.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {alignments.map((al) => {
                const curves = computeCurveDataTable(al);
                return (
                  <div key={al.id} className="p-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                      <span className="truncate">{al.name}</span>
                      <span className="font-mono-cad text-[9.5px] text-[var(--cm-cyan)]">
                        {al.designSpeedKmh} km/h
                      </span>
                    </div>
                    <div className="text-[9.5px] text-[var(--cm-text-subtle)]">
                      {al.pis.length} PIs · {curves.length} curve(s) · Sta {al.stationInterval}m
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                      <button type="button" onClick={() => handleDrawAlignment(al)} className={btnGhostCls}>
                        Draw
                      </button>
                      <button type="button" onClick={() => handleCreateProfile(al.id)} className={btnGhostCls}>
                        + Profile
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDocument(
                            (prev) => ({
                              ...prev,
                              civilAlignments: (prev.civilAlignments ?? []).filter((x) => x.id !== al.id),
                            }),
                            true
                          )
                        }
                        className={btnDangerCls}
                      >
                        Del
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </PanelSection>
      )}

      {tab === 'profile' && (
        <PanelSection title="Profile Design" badge={profiles.length}>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              disabled={alignments.length === 0}
              onClick={() => alignments[0] && handleCreateProfile(alignments[0].id)}
              className={btnPrimaryCls}
            >
              + New Profile
            </button>
            <button type="button" onClick={onOpenPlanProfileSplit} className={btnGhostCls}>
              Plan / Profile
            </button>
          </div>
          {profiles.length === 0 ? (
            <div className="text-[10.5px] text-[var(--cm-text-subtle)] text-center py-2">
              Create an alignment first, then add a design profile.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {profiles.map((pf) => (
                <div key={pf.id} className="p-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="truncate">{pf.name}</span>
                    <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)]">{pf.pvis.length} PVIs</span>
                  </div>
                  {pf.pvis.slice(0, 4).map((pvi, i) => (
                    <div key={pvi.id} className="flex items-center justify-between text-[9.5px] font-mono-cad text-[var(--cm-text-muted)]">
                      <span>PVI {i + 1}: {pvi.station.toFixed(0)}m</span>
                      <span>EL {pvi.elevation.toFixed(2)}m</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          civilProfiles: (prev.civilProfiles ?? []).filter((x) => x.id !== pf.id),
                        }),
                        true
                      )
                    }
                    className={btnDangerCls}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </PanelSection>
      )}

      {tab === 'points' && (
        <PanelSection title="3D COGO Points" badge={cogoPoints.length}>
          <div className="grid grid-cols-4 gap-1">
            <input value={ptE} onChange={(e) => setPtE(e.target.value)} placeholder="E" className={inputCls} title="Easting (X)" />
            <input value={ptN} onChange={(e) => setPtN(e.target.value)} placeholder="N" className={inputCls} title="Northing (Y)" />
            <input value={ptZ} onChange={(e) => setPtZ(e.target.value)} placeholder="Z" className={inputCls} title="Elevation (Z)" />
            <input value={ptCode} onChange={(e) => setPtCode(e.target.value)} placeholder="Code" className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={handleAddCogoPoint} className={btnPrimaryCls}>
              + Add 3D Point
            </button>
            <button type="button" onClick={handleSeedSurveyPoints} className={btnGhostCls}>
              Survey Grid (25)
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={handlePlaceCogoOnCanvas} className={btnGhostCls}>
              Place on Canvas
            </button>
            <button
              type="button"
              onClick={() => {
                const csv = ['Point,Easting,Northing,Elevation,Code']
                  .concat(cogoPoints.map((p) => `${p.pointNumber},${p.easting},${p.northing},${p.elevation},${p.code}`))
                  .join('\n');
                triggerDownloadBlob(csv, 'cogo_points.csv', 'text/csv');
              }}
              className={btnGhostCls}
            >
              Export CSV
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-0.5 text-[9.5px] font-mono-cad">
            {cogoPoints.slice(0, 30).map((p) => (
              <div key={p.id} className="flex items-center justify-between px-1.5 py-0.5 rounded bg-[var(--cm-surface-solid)]">
                <span className="text-[var(--cm-cyan)]">#{p.pointNumber}</span>
                <span>({p.easting}, {p.northing})</span>
                <span className="text-[#34d399]">Z={p.elevation}</span>
                <span className="text-[var(--cm-text-subtle)]">{p.code}</span>
              </div>
            ))}
          </div>
        </PanelSection>
      )}

      {tab === 'surface' && (
        <PanelSection title="Surface Design" badge={`${tinStats.triangles.length} TIN`}>
          <div className="grid grid-cols-2 gap-1 text-[10.5px]">
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={world.showTerrainSurface}
                onChange={(e) => patchWorld({ showTerrainSurface: e.target.checked })}
              />
              Terrain Surface
            </label>
            <label className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={world.showCorridor3d}
                onChange={(e) => patchWorld({ showCorridor3d: e.target.checked })}
              />
              3D Corridor
            </label>
          </div>
          <FieldRow label="Surface Style">
            <select
              value={world.surfaceStyle}
              onChange={(e) => patchWorld({ surfaceStyle: e.target.value as CivilSurfaceStyleId })}
              className={inputCls}
            >
              <option value="shaded_contours">Shaded Contours</option>
              <option value="triangles">TIN Triangles</option>
              <option value="slope_analysis">Slope Analysis</option>
              <option value="cut_fill">Cut / Fill</option>
              <option value="elevation_bands">Elevation Bands</option>
              <option value="watershed">Watershed</option>
            </select>
          </FieldRow>
          <FieldRow label="Contour Interval">
            <input
              type="number"
              min={0.25}
              step={0.5}
              value={world.contourInterval}
              onChange={(e) => patchWorld({ contourInterval: Math.max(0.1, Number(e.target.value) || 1) })}
              className={inputCls}
            />
          </FieldRow>
          <FieldRow label="Vert. Exag.">
            <input
              type="number"
              min={1}
              max={20}
              value={world.verticalExaggeration}
              onChange={(e) => patchWorld({ verticalExaggeration: Math.max(1, Number(e.target.value) || 1) })}
              className={inputCls}
            />
          </FieldRow>
          <FieldRow label="Corridor Width">
            <input
              type="number"
              min={2}
              value={world.corridorWidth}
              onChange={(e) => patchWorld({ corridorWidth: Math.max(2, Number(e.target.value) || 12) })}
              className={inputCls}
            />
          </FieldRow>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={handleDrawTinSurface} className={btnPrimaryCls}>
              Draw TIN Mesh
            </button>
            <button type="button" onClick={() => onOpenCivilStudio('surfaces')} className={btnGhostCls}>
              Surface Studio
            </button>
          </div>
          {elevBands.length > 0 && (
            <div className="space-y-0.5 pt-1 border-t border-[var(--cm-border)]/50">
              {elevBands.map((b, i) => (
                <div key={i} className="flex items-center justify-between text-[9.5px]">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: b.color }} />
                    {b.minElev.toFixed(1)} – {b.maxElev.toFixed(1)}m
                  </span>
                  <span className="font-mono-cad text-[var(--cm-text-subtle)]">{b.areaPct.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          )}
        </PanelSection>
      )}

      {tab === 'labels' && (
        <PanelSection title="Automatic Labels">
          <div className="space-y-1.5">
            <button type="button" onClick={handleAutoLabelStations} className={`${btnPrimaryCls} w-full`}>
              Auto-Label Alignment Stations (0+000)
            </button>
            <button type="button" onClick={handleAutoLabelPointElevs} className={`${btnGhostCls} w-full`}>
              Auto-Label 3D Point Elevations
            </button>
            <button type="button" onClick={handleAutoLabelSegments} className={`${btnGhostCls} w-full`}>
              Auto-Label Line/Polyline Lengths
            </button>
            <button type="button" onClick={handleClearAutoLabels} className={`${btnDangerCls} w-full`}>
              Clear AUTO-LABELS Layer
            </button>
          </div>
        </PanelSection>
      )}

      {tab === 'more' && (
        <PanelSection title="Civil & Rail Modules">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => onUpdateDocument((prev) => createSampleFeatureLine(prev), true)}
              className={btnGhostCls}
            >
              + Feature Line
            </button>
            <button
              type="button"
              onClick={() => onUpdateDocument((prev) => createSampleParcel(prev), true)}
              className={btnGhostCls}
            >
              + Parcel
            </button>
            <button
              type="button"
              onClick={() => onUpdateDocument((prev) => createDefaultPipeNetwork(prev), true)}
              className={btnGhostCls}
            >
              + Pipe Network
            </button>
            <button
              type="button"
              onClick={() =>
                alignments[0] &&
                onUpdateDocument((prev) => createSampleLineGroupEntry(prev, alignments[0].id, 20, 12), true)
              }
              className={btnGhostCls}
            >
              + Cross Sections
            </button>
            <button type="button" onClick={() => onOpenCivilStudio('pipes')} className={btnGhostCls}>
              Pipe Studio
            </button>
            <button type="button" onClick={() => onOpenRailTool('rail_lines')} className={btnGhostCls}>
              Rail Tools
            </button>
            <button
              type="button"
              onClick={() => triggerDownloadBlob(exportLandXml(doc), 'civil_design.xml', 'application/xml')}
              className={btnGhostCls}
            >
              Export LandXML
            </button>
            <button
              type="button"
              onClick={() => triggerDownloadBlob(exportCivilGeoJson(doc), 'civil_design.geojson', 'application/geo+json')}
              className={btnGhostCls}
            >
              Export GeoJSON
            </button>
          </div>
        </PanelSection>
      )}
    </div>
  );
};

/* ── 10. OPTIONAL: BLOCK ATTRIBUTES PANEL ────────────────────────────────── */

export const StudioAttributesPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
}) => {
  const [tag, setTag] = useState('TAG_1');
  const [prompt, setPrompt] = useState('Enter value:');
  const [defaultVal, setDefaultVal] = useState('VALUE');
  const [height, setHeight] = useState(2.5);
  const [invisible, setInvisible] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const attdefs = useMemo(
    () => doc.entities.filter((e): e is AttDefEntity => e.type === 'attdef'),
    [doc.entities]
  );
  const attributedBlockRefs = useMemo(
    () =>
      doc.entities.filter(
        (e): e is BlockRefEntity =>
          e.type === 'blockref' &&
          (selectedIds.has(e.id) ||
            Object.keys(e.attributes ?? {}).length > 0 ||
            (doc.blocks[e.blockName]?.attributes?.length ?? 0) > 0)
      ),
    [doc.entities, doc.blocks, selectedIds]
  );

  const handleCreateAttDef = () => {
    const cleanTag = tag.trim().toUpperCase() || `ATTR_${attdefs.length + 1}`;
    const ent: AttDefEntity = {
      id: createId('attdef'),
      type: 'attdef',
      layerId: doc.activeLayerId,
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      tag: cleanTag,
      prompt: prompt.trim() || cleanTag,
      defaultValue: defaultVal,
      position: getSafeWorldCenter(doc),
      height: Math.max(0.5, height || 2.5),
      rotation: 0,
      align: 'left',
      styleId: doc.activeTextStyleId,
      invisible,
    };
    onUpdateDocument((prev) => ({ ...prev, entities: [...prev.entities, ent] }), true);
    setStatus(`Created ATTDEF "${cleanTag}".`);
  };

  const handleUpdateRefAttr = (entityId: string, key: string, value: string) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((e) =>
          e.id === entityId && e.type === 'blockref'
            ? { ...e, attributes: { ...(e.attributes ?? {}), [key]: value } }
            : e
        ),
      }),
      true
    );
  };

  const handleAttSync = () => {
    let synced = 0;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((e) => {
          if (e.type !== 'blockref') return e;
          const defAttrs = prev.blocks[e.blockName]?.attributes;
          if (!defAttrs || defAttrs.length === 0) return e;
          const nextAttrs = { ...(e.attributes ?? {}) };
          for (const da of defAttrs) {
            if (nextAttrs[da.tag] === undefined) {
              nextAttrs[da.tag] = da.defaultValue;
              synced++;
            }
          }
          return { ...e, attributes: nextAttrs };
        }),
      }),
      true
    );
    setStatus(`ATTSYNC complete (${synced} attribute(s) synced).`);
  };

  const handleInsertScheduleTable = () => {
    const rows: string[][] = [['BLOCK', 'TAG', 'VALUE']];
    for (const br of attributedBlockRefs) {
      for (const [k, v] of Object.entries(br.attributes ?? {})) {
        rows.push([br.blockName, k, v]);
      }
    }
    const table: TableEntity = {
      id: createId('tbl'),
      type: 'table',
      layerId: doc.activeLayerId,
      color: 'BYLAYER',
      linetype: 'BYLAYER',
      lineweight: -1,
      transparency: 0,
      position: getSafeWorldCenter(doc),
      rows: rows.length,
      cols: 3,
      rowHeights: rows.map(() => 10),
      colWidths: [35, 30, 40],
      cells: rows,
      textHeight: 2.5,
      headerRow: true,
    };
    onUpdateDocument((prev) => ({ ...prev, entities: [...prev.entities, table] }), true);
    setStatus(`Inserted attribute table (${rows.length - 1} rows).`);
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--cm-text)]">
          <CmAttributeIcon size={13} className="text-[var(--cm-cyan)]" />
          Attributes
        </span>
        <button type="button" onClick={handleAttSync} className={btnGhostCls}>
          ATTSYNC
        </button>
      </div>

      {status && <div className="text-[10px] text-[var(--cm-cyan)] px-1">{status}</div>}

      <PanelSection title="Create ATTDEF">
        <FieldRow label="Tag">
          <input value={tag} onChange={(e) => setTag(e.target.value)} className={inputCls} />
        </FieldRow>
        <FieldRow label="Prompt">
          <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className={inputCls} />
        </FieldRow>
        <FieldRow label="Default Value">
          <input value={defaultVal} onChange={(e) => setDefaultVal(e.target.value)} className={inputCls} />
        </FieldRow>
        <FieldRow label="Text Height">
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={height}
            onChange={(e) => setHeight(Number(e.target.value) || 2.5)}
            className={inputCls}
          />
        </FieldRow>
        <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--cm-text-muted)]">
          <input type="checkbox" checked={invisible} onChange={(e) => setInvisible(e.target.checked)} />
          Invisible attribute
        </label>
        <button type="button" onClick={handleCreateAttDef} className={`${btnPrimaryCls} w-full`}>
          + Insert Attribute Definition
        </button>
      </PanelSection>

      <PanelSection title="Block Instance Attributes" badge={attributedBlockRefs.length}>
        {attributedBlockRefs.length === 0 ? (
          <div className="text-[10.5px] text-[var(--cm-text-subtle)] text-center py-2">
            No attributed block references in drawing.
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {attributedBlockRefs.map((br) => {
              const allKeys = Array.from(
                new Set([
                  ...Object.keys(br.attributes ?? {}),
                  ...(doc.blocks[br.blockName]?.attributes?.map((a) => a.tag) ?? []),
                ])
              );
              return (
                <div key={br.id} className="p-1.5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] space-y-1">
                  <div className="text-[10.5px] font-semibold text-[var(--cm-cyan)]">{br.blockName}</div>
                  {allKeys.map((k) => (
                    <FieldRow key={k} label={k}>
                      <input
                        value={br.attributes?.[k] ?? ''}
                        onChange={(e) => handleUpdateRefAttr(br.id, k, e.target.value)}
                        className={inputCls}
                      />
                    </FieldRow>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-2 gap-1">
          <button type="button" onClick={handleInsertScheduleTable} className={btnGhostCls}>
            Insert Table
          </button>
          <button
            type="button"
            onClick={() => {
              const csv = ['Block,Tag,Value']
                .concat(
                  attributedBlockRefs.flatMap((br) =>
                    Object.entries(br.attributes ?? {}).map(([k, v]) => `"${br.blockName}","${k}","${v}"`)
                  )
                )
                .join('\n');
              triggerDownloadBlob(csv, 'block_attributes.csv', 'text/csv');
            }}
            className={btnGhostCls}
          >
            Export CSV
          </button>
        </div>
      </PanelSection>
    </div>
  );
};

/* ── 11. OPTIONAL: DYNAMIC BLOCKS PANEL ──────────────────────────────────── */

export const StudioDynamicBlocksPanelBody: React.FC<StudioPanelContextProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onInsertBlock,
}) => {
  const blockNames = Object.keys(doc.blocks);
  const selectedRef = useMemo(
    () => doc.entities.find((e): e is BlockRefEntity => selectedIds.has(e.id) && e.type === 'blockref'),
    [doc.entities, selectedIds]
  );
  const [targetBlockName, setTargetBlockName] = useState<string>(blockNames[0] ?? '');
  const [paramKind, setParamKind] = useState<DynamicBlockParameter['kind']>('visibility');
  const [paramLabel, setParamLabel] = useState('Visibility');
  const [optionsText, setOptionsText] = useState('Default, Variant A, Variant B');

  const dynamicBlocks = useMemo(
    () =>
      Object.values(doc.blocks).filter(
        (b) => (b.dynamicParams?.length ?? 0) > 0 || (b.visibilityStates?.length ?? 0) > 0
      ),
    [doc.blocks]
  );

  const patchSelectedRef = (patch: Partial<BlockRefEntity>) => {
    if (!selectedRef) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((e) =>
          e.id === selectedRef.id && e.type === 'blockref' ? { ...e, ...patch } : e
        ),
      }),
      true
    );
  };

  const handleAddDynamicParam = () => {
    const blkName = targetBlockName || blockNames[0];
    if (!blkName || !doc.blocks[blkName]) return;
    const opts = optionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const param: DynamicBlockParameter = {
      id: createId('dynp'),
      kind: paramKind,
      label: paramLabel.trim() || paramKind,
      options: paramKind === 'visibility' || paramKind === 'lookup' ? opts : undefined,
      value: paramKind === 'linear' ? 1 : opts[0] || '',
      axis: 'x',
      minVal: 0.25,
      maxVal: 4,
    };
    onUpdateDocument((prev) => {
      const blk = prev.blocks[blkName];
      if (!blk) return prev;
      return {
        ...prev,
        blocks: {
          ...prev.blocks,
          [blkName]: {
            ...blk,
            dynamicParams: [...(blk.dynamicParams ?? []), param],
            ...(paramKind === 'visibility' && opts.length > 0
              ? {
                  visibilityStates: Array.from(new Set([...(blk.visibilityStates ?? []), ...opts])),
                  activeVisibilityState: blk.activeVisibilityState || opts[0],
                }
              : {}),
          },
        },
      };
    }, true);
  };

  return (
    <div className="p-2 space-y-2">
      <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-[var(--cm-text)]">
        <CmDynamicBlockIcon size={13} className="text-[var(--cm-cyan)]" />
        Dynamic Blocks ({dynamicBlocks.length})
      </div>

      {selectedRef && (
        <PanelSection title={`Selected: ${selectedRef.blockName}`}>
          <FieldRow label="Flip">
            <div className="flex items-center gap-1 w-full">
              <button
                type="button"
                onClick={() => patchSelectedRef({ flipX: !selectedRef.flipX })}
                className={`flex-1 h-6 rounded border text-[10px] font-semibold ${
                  selectedRef.flipX
                    ? 'border-[var(--cm-cyan)] bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                    : 'border-[var(--cm-border)] text-[var(--cm-text-muted)]'
                }`}
              >
                Flip X
              </button>
              <button
                type="button"
                onClick={() => patchSelectedRef({ flipY: !selectedRef.flipY })}
                className={`flex-1 h-6 rounded border text-[10px] font-semibold ${
                  selectedRef.flipY
                    ? 'border-[var(--cm-cyan)] bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)]'
                    : 'border-[var(--cm-border)] text-[var(--cm-text-muted)]'
                }`}
              >
                Flip Y
              </button>
            </div>
          </FieldRow>
          <FieldRow label="Stretch X">
            <input
              type="range"
              min={0.25}
              max={4}
              step={0.05}
              value={selectedRef.stretchX ?? 1}
              onChange={(e) => patchSelectedRef({ stretchX: Number(e.target.value) })}
              className="flex-1 accent-[var(--cm-cyan)]"
            />
            <span className="font-mono-cad text-[10px] w-7 text-right">
              {(selectedRef.stretchX ?? 1).toFixed(2)}
            </span>
          </FieldRow>
          <FieldRow label="Stretch Y">
            <input
              type="range"
              min={0.25}
              max={4}
              step={0.05}
              value={selectedRef.stretchY ?? 1}
              onChange={(e) => patchSelectedRef({ stretchY: Number(e.target.value) })}
              className="flex-1 accent-[var(--cm-cyan)]"
            />
            <span className="font-mono-cad text-[10px] w-7 text-right">
              {(selectedRef.stretchY ?? 1).toFixed(2)}
            </span>
          </FieldRow>
          <FieldRow label="Rotation °">
            <input
              type="number"
              value={selectedRef.rotation}
              onChange={(e) => patchSelectedRef({ rotation: Number(e.target.value) || 0 })}
              className={inputCls}
            />
          </FieldRow>
          {(doc.blocks[selectedRef.blockName]?.visibilityStates?.length ?? 0) > 0 && (
            <FieldRow label="Visibility">
              <select
                value={selectedRef.visibilityState || doc.blocks[selectedRef.blockName].visibilityStates![0]}
                onChange={(e) => patchSelectedRef({ visibilityState: e.target.value })}
                className={inputCls}
              >
                {doc.blocks[selectedRef.blockName].visibilityStates!.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </FieldRow>
          )}
        </PanelSection>
      )}

      <PanelSection title="Add Dynamic Parameter">
        <FieldRow label="Block">
          <select
            value={targetBlockName || blockNames[0] || ''}
            onChange={(e) => setTargetBlockName(e.target.value)}
            className={inputCls}
          >
            {blockNames.length === 0 && <option value="">No blocks</option>}
            {blockNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </FieldRow>
        <FieldRow label="Parameter">
          <select
            value={paramKind}
            onChange={(e) => setParamKind(e.target.value as DynamicBlockParameter['kind'])}
            className={inputCls}
          >
            <option value="visibility">Visibility State</option>
            <option value="flip">Flip Mirror</option>
            <option value="linear">Linear Stretch</option>
            <option value="lookup">Lookup Table</option>
          </select>
        </FieldRow>
        <FieldRow label="Label">
          <input value={paramLabel} onChange={(e) => setParamLabel(e.target.value)} className={inputCls} />
        </FieldRow>
        {(paramKind === 'visibility' || paramKind === 'lookup') && (
          <FieldRow label="States">
            <input
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              placeholder="A, B, C"
              className={inputCls}
            />
          </FieldRow>
        )}
        <button
          type="button"
          disabled={blockNames.length === 0}
          onClick={handleAddDynamicParam}
          className={`${btnPrimaryCls} w-full`}
        >
          + Add Dynamic Parameter
        </button>
      </PanelSection>

      <PanelSection title="Dynamic Block Library" badge={dynamicBlocks.length}>
        {dynamicBlocks.length === 0 ? (
          <div className="text-[10.5px] text-[var(--cm-text-subtle)] text-center py-2">
            No dynamic blocks configured yet. Pick a block above to add parameters.
          </div>
        ) : (
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {dynamicBlocks.map((b) => (
              <div
                key={b.name}
                className="flex items-center justify-between gap-2 px-1.5 py-1 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-solid)] text-[11px]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{b.name}</div>
                  <div className="text-[9.5px] text-[var(--cm-text-subtle)]">
                    {(b.dynamicParams?.length ?? 0)} param(s)
                    {(b.visibilityStates?.length ?? 0) > 0 ? ` · ${b.visibilityStates!.length} states` : ''}
                  </div>
                </div>
                <button type="button" onClick={() => onInsertBlock(b.name)} className={btnPrimaryCls}>
                  Insert
                </button>
              </div>
            ))}
          </div>
        )}
      </PanelSection>
    </div>
  );
};
