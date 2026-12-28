import React, { useMemo, useState } from 'react';
import { CmChevronDownIcon, CmTrashIcon } from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import { HATCH_PATTERN_CATALOG, computeHatchNetArea } from '../../engine/hatchPatterns';
import { computeDimensionMeasurement, degToRad, radToDeg } from '../../engine/math';
import type {
  ArcEntity,
  AttDefEntity,
  BlockRefEntity,
  CadEntity,
  CircleEntity,
  DimensionArrowStyle,
  DimensionEntity,
  DrawingDocument,
  EllipseEntity,
  HatchEntity,
  HatchGradientType,
  HatchPatternName,
  LeaderAttachmentMode,
  LeaderEntity,
  LeaderFrameStyle,
  LeaderLineType,
  LeaderTagShape,
  LineEntity,
  LinetypeName,
  MLineEntity,
  MTextEntity,
  Point2D,
  PointEntity,
  PolygonEntity,
  PolylineEntity,
  RayEntity,
  RectEntity,
  SplineEntity,
  TableEntity,
  TextEntity,
  TextJustifyCode,
  XLineEntity,
} from '../../engine/types';

export interface StudioObjectPropertiesProps {
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, pushHistory?: boolean) => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onDeleteSelected: () => void;
  onSelectEntities?: (ids: string[]) => void;
}

const LINETYPES: Array<LinetypeName | 'BYLAYER' | 'BYBLOCK'> = [
  'BYLAYER',
  'BYBLOCK',
  'Continuous',
  'Dashed',
  'Hidden',
  'Center',
  'DashDot',
  'Phantom',
];

const LINEWEIGHT_OPTIONS: Array<{ value: number; label: string }> = [
  { value: -1, label: 'ByLayer' },
  { value: -2, label: 'ByBlock' },
  { value: 0.0, label: '0.00 mm' },
  { value: 0.05, label: '0.05 mm' },
  { value: 0.09, label: '0.09 mm' },
  { value: 0.13, label: '0.13 mm' },
  { value: 0.15, label: '0.15 mm' },
  { value: 0.18, label: '0.18 mm' },
  { value: 0.2, label: '0.20 mm' },
  { value: 0.25, label: '0.25 mm' },
  { value: 0.3, label: '0.30 mm' },
  { value: 0.35, label: '0.35 mm' },
  { value: 0.4, label: '0.40 mm' },
  { value: 0.5, label: '0.50 mm' },
  { value: 0.6, label: '0.60 mm' },
  { value: 0.7, label: '0.70 mm' },
  { value: 0.8, label: '0.80 mm' },
  { value: 0.9, label: '0.90 mm' },
  { value: 1.0, label: '1.00 mm' },
  { value: 1.2, label: '1.20 mm' },
  { value: 1.4, label: '1.40 mm' },
  { value: 1.58, label: '1.58 mm' },
  { value: 2.0, label: '2.00 mm' },
  { value: 2.11, label: '2.11 mm' },
];

const COLOR_SWATCHES = [
  '#ffffff',
  '#ef4444',
  '#f59e0b',
  '#eab308',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
];

const ARROW_STYLES: DimensionArrowStyle[] = [
  'closed',
  'closed_blank',
  'closed_hollow',
  'open',
  'open_30',
  'right_angle',
  'tick',
  'oblique',
  'dot',
  'dot_small',
  'dot_blank',
  'origin',
  'box_filled',
  'box_blank',
  'datum_filled',
  'datum_blank',
  'integral',
  'none',
];

const JUSTIFY_CODES: TextJustifyCode[] = ['TL', 'TC', 'TR', 'ML', 'MC', 'MR', 'BL', 'BC', 'BR'];

const GRADIENT_TYPES: HatchGradientType[] = [
  'linear',
  'cylindrical',
  'invcylindrical',
  'spherical',
  'hemispherical',
  'curved',
];

const TYPE_LABELS: Record<CadEntity['type'], string> = {
  line: 'Line',
  polyline: 'Polyline',
  xline: 'Construction Line',
  ray: 'Ray',
  mline: 'Multiline',
  circle: 'Circle',
  arc: 'Arc',
  ellipse: 'Ellipse',
  rect: 'Rectangle',
  polygon: 'Polygon',
  spline: 'Spline',
  point: 'Point',
  hatch: 'Hatch',
  text: 'Text',
  mtext: 'MText',
  attdef: 'Attribute Def',
  blockref: 'Block Reference',
  dimension: 'Dimension',
  leader: 'Multileader',
  table: 'Table',
};

function fmt(n: number | undefined, d = 3): string {
  if (n === undefined || !Number.isFinite(n)) return '0';
  return Number(n.toFixed(d)).toString();
}

function parseNum(raw: string, fallback: number): number {
  const v = Number(raw);
  return Number.isFinite(v) ? v : fallback;
}

function polygonArea(pts: Point2D[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

function polylineLength(pts: Point2D[], closed: boolean): number {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  if (closed && pts.length > 2) {
    total += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
  }
  return total;
}

/* ── Reusable Compact AutoCAD Property Grid Primitives ────────────────────── */

const PropSection: React.FC<{
  title: string;
  defaultOpen?: boolean;
  badge?: string | number;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, badge, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-md border border-[var(--cm-border)] overflow-hidden bg-[var(--cm-surface-solid)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full h-6 px-2 flex items-center justify-between gap-2 text-left text-[10.5px] font-semibold bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[var(--cm-cyan)] transition-colors select-none"
      >
        <span className="truncate">{title}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {badge !== undefined && (
            <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-subtle)]">{badge}</span>
          )}
          <span
            className="cad-chevron-rot inline-flex text-[var(--cm-text-subtle)]"
            data-open={open ? 'true' : 'false'}
          >
            <CmChevronDownIcon size={10} />
          </span>
        </span>
      </button>
      {open && (
        <div className="divide-y divide-[var(--cm-border)] border-t border-[var(--cm-border)]">
          {children}
        </div>
      )}
    </div>
  );
};

const PropRow: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <div className="grid grid-cols-[96px_1fr] items-center min-h-[24px] px-2 py-0.5 gap-2 text-[10.5px]">
    <span className="text-[var(--cm-text-muted)] truncate" title={label}>
      {label}
    </span>
    <div className="min-w-0 flex items-center gap-1">{children}</div>
  </div>
);

const numInputCls =
  'w-full h-5 px-1.5 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[10.5px] font-mono-cad tabular-nums text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]';
const selectCls =
  'w-full h-5 px-1 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[10.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]';
const textCls =
  'w-full h-5 px-1.5 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[10.5px] text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]';

const NumField: React.FC<{
  value: number;
  step?: number | string;
  min?: number;
  max?: number;
  onCommit: (n: number) => void;
}> = ({ value, step = 'any', min, max, onCommit }) => (
  <input
    type="number"
    step={step}
    min={min}
    max={max}
    value={Number.isFinite(value) ? Number(value.toFixed(4)) : 0}
    onChange={(e) => {
      const next = parseNum(e.target.value, NaN);
      if (!Number.isFinite(next)) return;
      const clamped =
        min !== undefined && next < min ? min : max !== undefined && next > max ? max : next;
      onCommit(clamped);
    }}
    className={numInputCls}
  />
);

const ReadOnlyVal: React.FC<{ value: string }> = ({ value }) => (
  <span className="font-mono-cad text-[10.5px] tabular-nums text-[var(--cm-text-subtle)] truncate">
    {value}
  </span>
);

const ToggleBtn: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`h-5 px-2 rounded text-[10px] font-medium border transition-colors ${
      checked
        ? 'bg-[var(--cm-accent-soft)] border-[var(--cm-accent)] text-[var(--cm-cyan)]'
        : 'bg-[var(--cm-surface-muted)] border-[var(--cm-border)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]'
    }`}
  >
    {label || (checked ? 'Yes' : 'No')}
  </button>
);

const ColorField: React.FC<{
  value?: string;
  allowByLayer?: boolean;
  onChange: (val: string) => void;
}> = ({ value, allowByLayer = true, onChange }) => {
  const normalized = (value || 'BYLAYER').toUpperCase();
  const hexVal =
    value && /^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff';
  return (
    <div className="flex items-center gap-1 w-full min-w-0">
      <input
        type="color"
        value={hexVal}
        onChange={(e) => onChange(e.target.value)}
        title="Pick custom color"
        className="w-5 h-5 p-0 border border-[var(--cm-border)] rounded cursor-pointer bg-transparent shrink-0"
      />
      {allowByLayer ? (
        <select
          value={normalized === 'BYLAYER' || normalized === 'BYBLOCK' ? normalized : 'CUSTOM'}
          onChange={(e) => {
            if (e.target.value === 'BYLAYER' || e.target.value === 'BYBLOCK') {
              onChange(e.target.value);
            } else {
              onChange(hexVal);
            }
          }}
          className={selectCls}
        >
          <option value="BYLAYER">ByLayer</option>
          <option value="BYBLOCK">ByBlock</option>
          <option value="CUSTOM">{value && /^#/.test(value) ? value : 'Custom'}</option>
        </select>
      ) : (
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#hex"
          className={textCls}
        />
      )}
    </div>
  );
};

/* ── Main AutoCAD-Style Properties Palette ───────────────────────────────── */

export const StudioObjectProperties: React.FC<StudioObjectPropertiesProps> = ({
  doc,
  selectedIds,
  onUpdateDocument,
  onExecuteCommand,
  onDeleteSelected,
  onSelectEntities,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | CadEntity['type']>('all');
  const [vertexIdx, setVertexIdx] = useState(0);
  const [tableRowIdx, setTableRowIdx] = useState(0);
  const [tableColIdx, setTableColIdx] = useState(0);
  const [lockUniformScale, setLockUniformScale] = useState(true);

  const selectedEntities = useMemo(
    () => (selectedIds.size === 0 ? [] : doc.entities.filter((e) => selectedIds.has(e.id))),
    [doc.entities, selectedIds]
  );

  const typeCounts = useMemo(() => {
    const map = new Map<CadEntity['type'], number>();
    for (const ent of selectedEntities) {
      map.set(ent.type, (map.get(ent.type) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [selectedEntities]);

  const effectiveFilter: 'all' | CadEntity['type'] =
    typeFilter !== 'all' && typeCounts.some(([t]) => t === typeFilter) ? typeFilter : 'all';

  const activeEntities = useMemo(
    () =>
      effectiveFilter === 'all'
        ? selectedEntities
        : selectedEntities.filter((e) => e.type === effectiveFilter),
    [selectedEntities, effectiveFilter]
  );

  const activeIdSet = useMemo(() => new Set(activeEntities.map((e) => e.id)), [activeEntities]);
  const single = activeEntities.length === 1 ? activeEntities[0] : null;

  const updateActive = (fn: (ent: CadEntity) => CadEntity, pushHistory = true) => {
    if (activeIdSet.size === 0) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((ent) => (activeIdSet.has(ent.id) ? fn(ent) : ent)),
      }),
      pushHistory
    );
  };

  const updateSingle = <T extends CadEntity>(patch: Partial<T>, pushHistory = true) => {
    if (!single) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((ent) =>
          ent.id === single.id ? ({ ...ent, ...patch } as CadEntity) : ent
        ),
      }),
      pushHistory
    );
  };

  // No Selection View — Document & Drafting Settings
  if (selectedEntities.length === 0) {
    const s = doc.settings;
    const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);
    return (
      <div className="p-2 space-y-1.5 text-[11px]">
        <div className="h-7 px-2 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] flex items-center justify-between">
          <span className="font-semibold text-[var(--cm-text)]">No Selection</span>
          <span className="text-[10px] font-mono-cad text-[var(--cm-text-subtle)]">
            {doc.entities.length} objects
          </span>
        </div>

        <PropSection title="General">
          <PropRow label="Active Layer">
            <select
              value={doc.activeLayerId}
              onChange={(e) =>
                onUpdateDocument((prev) => ({ ...prev, activeLayerId: e.target.value }), true)
              }
              className={selectCls}
            >
              {doc.layers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </PropRow>
          <PropRow label="Layer Color">
            <span
              className="w-3 h-3 rounded-sm border border-[var(--cm-border-strong)] shrink-0"
              style={{ backgroundColor: activeLayer?.color || '#ffffff' }}
            />
            <ReadOnlyVal value={activeLayer?.color || '#ffffff'} />
          </PropRow>
          <PropRow label="Global LTSCALE">
            <NumField
              value={s.ltscale ?? 1}
              min={0.01}
              step={0.1}
              onCommit={(n) =>
                onUpdateDocument(
                  (prev) => ({ ...prev, settings: { ...prev.settings, ltscale: n } }),
                  true
                )
              }
            />
          </PropRow>
          <PropRow label="Units">
            <ReadOnlyVal value={`${s.units} (P=${s.precision})`} />
          </PropRow>
          <PropRow label="Lineweights">
            <ToggleBtn
              checked={s.lineweightDisplay}
              onChange={(v) =>
                onUpdateDocument(
                  (prev) => ({ ...prev, settings: { ...prev.settings, lineweightDisplay: v } }),
                  false
                )
              }
              label={s.lineweightDisplay ? 'On' : 'Off'}
            />
          </PropRow>
          <PropRow label="File">
            <ReadOnlyVal value={doc.metadata.filename} />
          </PropRow>
        </PropSection>

        <PropSection title="Drafting Aids" defaultOpen={true}>
          <PropRow label="Grid / Snap">
            <ToggleBtn
              checked={s.grid}
              onChange={(v) =>
                onUpdateDocument((p) => ({ ...p, settings: { ...p.settings, grid: v } }), false)
              }
              label="Grid"
            />
            <ToggleBtn
              checked={s.snap}
              onChange={(v) =>
                onUpdateDocument((p) => ({ ...p, settings: { ...p.settings, snap: v } }), false)
              }
              label="Snap"
            />
          </PropRow>
          <PropRow label="Ortho / Polar">
            <ToggleBtn
              checked={s.ortho}
              onChange={(v) =>
                onUpdateDocument((p) => ({ ...p, settings: { ...p.settings, ortho: v } }), false)
              }
              label="Ortho"
            />
            <ToggleBtn
              checked={s.polar}
              onChange={(v) =>
                onUpdateDocument((p) => ({ ...p, settings: { ...p.settings, polar: v } }), false)
              }
              label="Polar"
            />
          </PropRow>
          <PropRow label="OSNAP / DYN">
            <ToggleBtn
              checked={s.osnap}
              onChange={(v) =>
                onUpdateDocument((p) => ({ ...p, settings: { ...p.settings, osnap: v } }), false)
              }
              label="OSNAP"
            />
            <ToggleBtn
              checked={s.dynInput}
              onChange={(v) =>
                onUpdateDocument((p) => ({ ...p, settings: { ...p.settings, dynInput: v } }), false)
              }
              label="DYN"
            />
          </PropRow>
          <PropRow label="Anno Scale">
            <ReadOnlyVal value={s.annoScale || '1:1'} />
          </PropRow>
        </PropSection>

        <PropSection title="Drawing Statistics" badge={doc.entities.length}>
          <PropRow label="Entities">
            <ReadOnlyVal value={String(doc.entities.length)} />
          </PropRow>
          <PropRow label="Layers">
            <ReadOnlyVal value={String(doc.layers.length)} />
          </PropRow>
          <PropRow label="Blocks">
            <ReadOnlyVal value={String(Object.keys(doc.blocks || {}).length)} />
          </PropRow>
          <PropRow label="Layouts">
            <ReadOnlyVal value={String(doc.layouts.length)} />
          </PropRow>
          <PropRow label="Text Styles">
            <ReadOnlyVal value={String(doc.textStyles.length)} />
          </PropRow>
          <PropRow label="Dim Styles">
            <ReadOnlyVal value={String(doc.dimStyles.length)} />
          </PropRow>
        </PropSection>

        {/* Quick Select shortcut */}
        <button
          type="button"
          onClick={() => onExecuteCommand('QSELECT')}
          className="w-full h-7 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[10.5px] font-medium text-[var(--cm-cyan)] transition-colors"
        >
          Quick Select (QSELECT)…
        </button>

        {/* Non-Entity Properties: Paper Space Viewports */}
        {(() => {
          const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId);
          const vps = activeLayout && !activeLayout.isModel ? activeLayout.viewports : [];
          if (vps.length === 0) return null;
          const updateVp = (vpId: string, patch: Partial<typeof vps[number]>) => {
            onUpdateDocument(
              (prev) => ({
                ...prev,
                layouts: prev.layouts.map((l) =>
                  l.id === activeLayout!.id
                    ? {
                        ...l,
                        viewports: l.viewports.map((v) =>
                          v.id === vpId ? { ...v, ...patch } : v
                        ),
                      }
                    : l
                ),
              }),
              true
            );
          };
          return (
            <PropSection title={`Viewports — ${activeLayout?.name || 'Layout'}`} badge={vps.length}>
              {vps.map((vp, idx) => (
                <div key={vp.id} className="divide-y divide-[var(--cm-border)]/70">
                  <PropRow label={vp.name || `VP ${idx + 1}`}>
                    <ToggleBtn
                      checked={vp.on !== false}
                      onChange={(on) => updateVp(vp.id, { on })}
                      label={vp.on !== false ? 'On' : 'Off'}
                    />
                    <ToggleBtn
                      checked={Boolean(vp.locked)}
                      onChange={(locked) => updateVp(vp.id, { locked })}
                      label={vp.locked ? 'Locked' : 'Unlock'}
                    />
                  </PropRow>
                  <PropRow label="Scale / Twist">
                    <NumField
                      value={vp.modelScale}
                      min={0.0001}
                      step={0.01}
                      onCommit={(modelScale) => updateVp(vp.id, { modelScale })}
                    />
                    <NumField
                      value={vp.twistAngle ?? 0}
                      onCommit={(twistAngle) => updateVp(vp.id, { twistAngle })}
                    />
                  </PropRow>
                  <PropRow label="Display">
                    <ToggleBtn
                      checked={vp.showBorder !== false}
                      onChange={(showBorder) => updateVp(vp.id, { showBorder })}
                      label="Border"
                    />
                    <ToggleBtn
                      checked={Boolean(vp.showGrid)}
                      onChange={(showGrid) => updateVp(vp.id, { showGrid })}
                      label="Grid"
                    />
                  </PropRow>
                  <PropRow label="Size W×H (mm)">
                    <NumField
                      value={vp.width}
                      min={5}
                      onCommit={(width) => updateVp(vp.id, { width })}
                    />
                    <NumField
                      value={vp.height}
                      min={5}
                      onCommit={(height) => updateVp(vp.id, { height })}
                    />
                  </PropRow>
                  <PropRow label="Anno Scale">
                    <button
                      type="button"
                      onClick={() => {
                        const ratio = vp.modelScale > 0 ? Math.max(0.01, Number((1 / vp.modelScale).toFixed(2))) : 1;
                        updateVp(vp.id, { annoScaleRatio: ratio });
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            settings: {
                              ...prev.settings,
                              annoScale: ratio >= 1 ? `1:${ratio}` : `${Number((1 / ratio).toFixed(2))}:1`,
                              annoScaleRatio: ratio,
                            },
                          }),
                          true
                        );
                      }}
                      className="h-5 px-2 rounded border border-[var(--cm-border)] cm-surface-solid text-[10px] text-[var(--cm-cyan)] hover:bg-[var(--cm-surface-hover)]"
                      title="Sync viewport & drawing annotative scale to match current viewport scale"
                    >
                      Sync {vp.modelScale > 0 ? `1:${Math.max(0.01, Number((1 / vp.modelScale).toFixed(1)))}` : '1:1'}
                    </button>
                    {vp.annoScaleRatio && (
                      <span className="font-mono-cad text-[9.5px] text-[var(--cm-text-muted)]">
                        1:{vp.annoScaleRatio}
                      </span>
                    )}
                  </PropRow>
                  {doc.layers.length > 0 && (
                    <PropRow label={`VP Freeze (${vp.hiddenLayerIds?.length ?? 0})`}>
                      <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto w-full">
                        {doc.layers.slice(0, 24).map((lay) => {
                          const frozenInVp = Boolean(vp.hiddenLayerIds?.includes(lay.id));
                          return (
                            <button
                              key={lay.id}
                              type="button"
                              onClick={() => {
                                const cur = vp.hiddenLayerIds || [];
                                const next = frozenInVp
                                  ? cur.filter((id) => id !== lay.id)
                                  : [...cur, lay.id];
                                updateVp(vp.id, { hiddenLayerIds: next });
                              }}
                              className={`h-5 px-1.5 rounded border text-[9.5px] truncate max-w-[96px] ${
                                frozenInVp
                                  ? 'border-sky-400/60 bg-sky-500/20 text-sky-300 line-through'
                                  : 'border-[var(--cm-border)] cm-surface-solid text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)]'
                              }`}
                              title={frozenInVp ? `Thaw ${lay.name} in this viewport` : `Freeze ${lay.name} in this viewport`}
                            >
                              {lay.name}
                            </button>
                          );
                        })}
                      </div>
                    </PropRow>
                  )}
                </div>
              ))}
            </PropSection>
          );
        })()}

        {/* Non-Entity Properties: XREFs, PDF/DWF/DGN Underlays & Raster Images */}
        {doc.xrefs && doc.xrefs.length > 0 && (() => {
          const updateXref = (
            xrefId: string,
            patch: Partial<NonNullable<DrawingDocument['xrefs']>[number]>
          ) => {
            onUpdateDocument(
              (prev) => ({
                ...prev,
                xrefs: (prev.xrefs || []).map((xr) =>
                  xr.id === xrefId ? { ...xr, ...patch } : xr
                ),
              }),
              true
            );
          };
          return (
            <PropSection title="XREFs / Underlays / Images" badge={doc.xrefs.length} defaultOpen={false}>
              {doc.xrefs.map((xr) => (
                <div key={xr.id} className="divide-y divide-[var(--cm-border)]/70">
                  <PropRow label={xr.name}>
                    <span className="font-mono-cad text-[9.5px] uppercase text-[var(--cm-cyan)]">
                      {xr.refKind || 'dwg'}
                    </span>
                    <ToggleBtn
                      checked={xr.status === 'loaded'}
                      onChange={(loaded) =>
                        updateXref(xr.id, { status: loaded ? 'loaded' : 'unloaded' })
                      }
                      label={xr.status === 'loaded' ? 'Loaded' : 'Unloaded'}
                    />
                  </PropRow>
                  <PropRow label="Fade (%)">
                    <input
                      type="range"
                      min={0}
                      max={90}
                      value={xr.fade ?? 0}
                      onChange={(e) => updateXref(xr.id, { fade: Number(e.target.value) })}
                      className="flex-1 min-w-0 accent-[var(--cm-accent)]"
                    />
                    <span className="font-mono-cad text-[10px] w-7 text-right text-[var(--cm-text-muted)]">
                      {xr.fade ?? 0}%
                    </span>
                  </PropRow>
                  <PropRow label="Scale X / Y">
                    <NumField
                      value={xr.scaleX}
                      onCommit={(scaleX) => updateXref(xr.id, { scaleX })}
                    />
                    <NumField
                      value={xr.scaleY}
                      onCommit={(scaleY) => updateXref(xr.id, { scaleY })}
                    />
                  </PropRow>
                  <PropRow label="Rot / Clip">
                    <NumField
                      value={xr.rotation}
                      onCommit={(rotation) => updateXref(xr.id, { rotation })}
                    />
                    <ToggleBtn
                      checked={Boolean(xr.clipEnabled)}
                      onChange={(clipEnabled) => updateXref(xr.id, { clipEnabled })}
                      label="Clip"
                    />
                  </PropRow>
                </div>
              ))}
            </PropSection>
          );
        })()}
      </div>
    );
  }

  // Common property values (detect mixed state across multi-selection)
  const commonLayer = activeEntities.every((e) => e.layerId === activeEntities[0].layerId)
    ? activeEntities[0].layerId
    : '__mixed__';
  const commonColor = activeEntities.every(
    (e) => (e.color || 'BYLAYER').toUpperCase() === (activeEntities[0].color || 'BYLAYER').toUpperCase()
  )
    ? activeEntities[0].color || 'BYLAYER'
    : undefined;
  const commonLinetype = activeEntities.every((e) => e.linetype === activeEntities[0].linetype)
    ? activeEntities[0].linetype
    : '__mixed__';
  const commonLtScale = activeEntities.every(
    (e) => (e.linetypeScale ?? 1) === (activeEntities[0].linetypeScale ?? 1)
  )
    ? activeEntities[0].linetypeScale ?? 1
    : 1;
  const commonLw = activeEntities.every((e) => e.lineweight === activeEntities[0].lineweight)
    ? activeEntities[0].lineweight
    : -999;
  const commonTrans = activeEntities.every(
    (e) => (e.transparency ?? 0) === (activeEntities[0].transparency ?? 0)
  )
    ? activeEntities[0].transparency ?? 0
    : 0;
  const commonElev = activeEntities.every(
    (e) => (e.elevation ?? 0) === (activeEntities[0].elevation ?? 0)
  )
    ? activeEntities[0].elevation ?? 0
    : 0;
  const commonAnno = activeEntities.every((e) => Boolean(e.annotative))
    ? true
    : false;

  const currentLayerObj =
    commonLayer !== '__mixed__' ? doc.layers.find((l) => l.id === commonLayer) : undefined;

  return (
    <div className="p-2 space-y-1.5 text-[11px]">
      {/* AutoCAD-style Object Type Filter Header */}
      <div className="flex items-center gap-1">
        <select
          aria-label="Filter selected object type"
          value={effectiveFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as 'all' | CadEntity['type']);
            setVertexIdx(0);
          }}
          className="flex-1 h-7 px-2 rounded-md border border-[var(--cm-border-strong)] bg-[var(--cm-surface-solid)] text-[11px] font-semibold text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
        >
          <option value="all">All ({selectedEntities.length})</option>
          {typeCounts.map(([t, n]) => (
            <option key={t} value={t}>
              {TYPE_LABELS[t]} ({n})
            </option>
          ))}
        </select>
        {effectiveFilter !== 'all' && onSelectEntities && (
          <button
            type="button"
            title="Select only this type"
            onClick={() => onSelectEntities(activeEntities.map((e) => e.id))}
            className="h-7 px-1.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[10px] font-medium text-[var(--cm-cyan)]"
          >
            Isolate
          </button>
        )}
        <button
          type="button"
          title="Quick Select (QSELECT)"
          onClick={() => onExecuteCommand('QSELECT')}
          className="h-7 px-1.5 rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[10px] font-medium text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] shrink-0"
        >
          QS
        </button>
        <button
          type="button"
          onClick={onDeleteSelected}
          title="Delete selected objects"
          className="w-7 h-7 flex items-center justify-center rounded-md border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] text-[var(--cm-danger)] shrink-0"
        >
          <CmTrashIcon size={13} />
        </button>
      </div>

      {/* General Section (All Objects) */}
      <PropSection title="General">
        <PropRow label="Color">
          <ColorField
            value={commonColor}
            onChange={(val) => updateActive((ent) => ({ ...ent, color: val }))}
          />
        </PropRow>
        <div className="px-2 py-1 flex flex-wrap gap-1 bg-[var(--cm-surface-solid)]">
          <button
            type="button"
            onClick={() => updateActive((ent) => ({ ...ent, color: 'BYLAYER' }))}
            className="h-4 px-1.5 rounded text-[9.5px] border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[var(--cm-text-muted)] hover:text-[var(--cm-text)]"
          >
            ByLayer
          </button>
          {COLOR_SWATCHES.map((sw) => (
            <button
              key={sw}
              type="button"
              onClick={() => updateActive((ent) => ({ ...ent, color: sw }))}
              title={sw}
              style={{ backgroundColor: sw }}
              className="w-4 h-4 rounded-sm border border-black/30 hover:scale-110 transition-transform"
            />
          ))}
        </div>
        <PropRow label="Layer">
          {currentLayerObj && (
            <span
              className="w-2.5 h-2.5 rounded-sm border border-black/30 shrink-0"
              style={{ backgroundColor: currentLayerObj.color }}
            />
          )}
          <select
            value={commonLayer}
            onChange={(e) => {
              if (e.target.value !== '__mixed__') {
                updateActive((ent) => ({ ...ent, layerId: e.target.value }));
              }
            }}
            className={selectCls}
          >
            {commonLayer === '__mixed__' && <option value="__mixed__">*Varies*</option>}
            {doc.layers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </PropRow>
        <PropRow label="Linetype">
          <select
            value={commonLinetype}
            onChange={(e) => {
              if (e.target.value !== '__mixed__') {
                updateActive((ent) => ({
                  ...ent,
                  linetype: e.target.value as LinetypeName | 'BYLAYER' | 'BYBLOCK',
                }));
              }
            }}
            className={selectCls}
          >
            {commonLinetype === '__mixed__' && <option value="__mixed__">*Varies*</option>}
            {LINETYPES.map((lt) => (
              <option key={lt} value={lt}>
                {lt}
              </option>
            ))}
          </select>
        </PropRow>
        <PropRow label="Linetype scale">
          <NumField
            value={commonLtScale}
            min={0.01}
            step={0.1}
            onCommit={(n) => updateActive((ent) => ({ ...ent, linetypeScale: n }))}
          />
        </PropRow>
        <PropRow label="Lineweight">
          <select
            value={commonLw}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v !== -999) updateActive((ent) => ({ ...ent, lineweight: v }));
            }}
            className={selectCls}
          >
            {commonLw === -999 && <option value={-999}>*Varies*</option>}
            {LINEWEIGHT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </PropRow>
        <PropRow label="Transparency">
          <input
            type="range"
            min={0}
            max={90}
            value={commonTrans}
            onChange={(e) =>
              updateActive((ent) => ({ ...ent, transparency: Number(e.target.value) }), false)
            }
            className="flex-1 min-w-0 accent-[var(--cm-accent)]"
          />
          <span className="font-mono-cad text-[10px] w-7 text-right text-[var(--cm-text-muted)]">
            {commonTrans}%
          </span>
        </PropRow>
        <PropRow label="Elevation">
          <NumField
            value={commonElev}
            onCommit={(n) => updateActive((ent) => ({ ...ent, elevation: n }))}
          />
        </PropRow>
        <PropRow label="Annotative">
          <ToggleBtn
            checked={commonAnno}
            onChange={(v) => updateActive((ent) => ({ ...ent, annotative: v }))}
          />
        </PropRow>
        <PropRow label="Hyperlink">
          <input
            type="text"
            value={single?.hyperlink || ''}
            placeholder="https://…"
            onChange={(e) =>
              updateActive((ent) => ({ ...ent, hyperlink: e.target.value || undefined }))
            }
            className={textCls}
          />
        </PropRow>
        {single && (
          <PropRow label="Handle">
            <ReadOnlyVal value={single.id} />
          </PropRow>
        )}
      </PropSection>

      {/* Type-Specific AutoCAD Geometry / Content Controls */}
      {single && single.type === 'line' && (() => {
        const ent = single as LineEntity;
        const dx = ent.p2.x - ent.p1.x;
        const dy = ent.p2.y - ent.p1.y;
        const len = Math.hypot(dx, dy);
        const angDeg = ((radToDeg(Math.atan2(dy, dx)) % 360) + 360) % 360;
        return (
          <PropSection title="Geometry — Line">
            <PropRow label="Start X">
              <NumField value={ent.p1.x} onCommit={(x) => updateSingle<LineEntity>({ p1: { ...ent.p1, x } })} />
            </PropRow>
            <PropRow label="Start Y">
              <NumField value={ent.p1.y} onCommit={(y) => updateSingle<LineEntity>({ p1: { ...ent.p1, y } })} />
            </PropRow>
            <PropRow label="End X">
              <NumField value={ent.p2.x} onCommit={(x) => updateSingle<LineEntity>({ p2: { ...ent.p2, x } })} />
            </PropRow>
            <PropRow label="End Y">
              <NumField value={ent.p2.y} onCommit={(y) => updateSingle<LineEntity>({ p2: { ...ent.p2, y } })} />
            </PropRow>
            <PropRow label="Delta X / Y">
              <ReadOnlyVal value={`${fmt(dx)} , ${fmt(dy)}`} />
            </PropRow>
            <PropRow label="Length">
              <NumField
                value={len}
                min={0.0001}
                onCommit={(newLen) => {
                  const r = Math.atan2(dy, dx);
                  updateSingle<LineEntity>({
                    p2: { x: ent.p1.x + Math.cos(r) * newLen, y: ent.p1.y + Math.sin(r) * newLen },
                  });
                }}
              />
            </PropRow>
            <PropRow label="Angle (°)">
              <NumField
                value={angDeg}
                onCommit={(newDeg) => {
                  const r = degToRad(newDeg);
                  const l = Math.max(0.0001, len);
                  updateSingle<LineEntity>({
                    p2: { x: ent.p1.x + Math.cos(r) * l, y: ent.p1.y + Math.sin(r) * l },
                  });
                }}
              />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'polyline' && (() => {
        const ent = single as PolylineEntity;
        const safeIdx = Math.max(0, Math.min(ent.points.length - 1, vertexIdx));
        const pt = ent.points[safeIdx] || { x: 0, y: 0 };
        const bulge = ent.bulges?.[safeIdx] ?? 0;
        const width = ent.widths?.[safeIdx] || { start: 0, end: 0 };
        return (
          <PropSection title="Geometry — Polyline" badge={`${ent.points.length} vtx`}>
            <PropRow label="Current vertex">
              <button
                type="button"
                onClick={() => setVertexIdx(Math.max(0, safeIdx - 1))}
                className="w-5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px]"
              >
                ‹
              </button>
              <ReadOnlyVal value={`${safeIdx + 1} / ${ent.points.length}`} />
              <button
                type="button"
                onClick={() => setVertexIdx(Math.min(ent.points.length - 1, safeIdx + 1))}
                className="w-5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px]"
              >
                ›
              </button>
              <button
                type="button"
                title="Insert vertex after current"
                onClick={() => {
                  const next = ent.points[(safeIdx + 1) % ent.points.length] || pt;
                  const mid = { x: (pt.x + next.x) / 2, y: (pt.y + next.y) / 2 };
                  const pts = [...ent.points];
                  pts.splice(safeIdx + 1, 0, mid);
                  updateSingle<PolylineEntity>({ points: pts });
                  setVertexIdx(safeIdx + 1);
                }}
                className="ml-auto px-1.5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px] text-[var(--cm-cyan)]"
              >
                +
              </button>
              {ent.points.length > 2 && (
                <button
                  type="button"
                  title="Remove current vertex"
                  onClick={() => {
                    const pts = ent.points.filter((_, i) => i !== safeIdx);
                    updateSingle<PolylineEntity>({ points: pts });
                    setVertexIdx(Math.max(0, safeIdx - 1));
                  }}
                  className="px-1.5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px] text-[var(--cm-danger)]"
                >
                  −
                </button>
              )}
            </PropRow>
            <PropRow label="Vertex X">
              <NumField
                value={pt.x}
                onCommit={(x) => {
                  const pts = ent.points.map((p, i) => (i === safeIdx ? { ...p, x } : p));
                  updateSingle<PolylineEntity>({ points: pts });
                }}
              />
            </PropRow>
            <PropRow label="Vertex Y">
              <NumField
                value={pt.y}
                onCommit={(y) => {
                  const pts = ent.points.map((p, i) => (i === safeIdx ? { ...p, y } : p));
                  updateSingle<PolylineEntity>({ points: pts });
                }}
              />
            </PropRow>
            <PropRow label="Segment Bulge">
              <NumField
                value={bulge}
                step={0.05}
                onCommit={(b) => {
                  const bulges = ent.points.map((_, i) => ent.bulges?.[i] ?? 0);
                  bulges[safeIdx] = b;
                  updateSingle<PolylineEntity>({ bulges });
                }}
              />
            </PropRow>
            <PropRow label="Start / End W">
              <NumField
                value={width.start}
                min={0}
                onCommit={(start) => {
                  const widths = ent.points.map((_, i) => ent.widths?.[i] || { start: 0, end: 0 });
                  widths[safeIdx] = { ...widths[safeIdx], start };
                  updateSingle<PolylineEntity>({ widths });
                }}
              />
              <NumField
                value={width.end}
                min={0}
                onCommit={(end) => {
                  const widths = ent.points.map((_, i) => ent.widths?.[i] || { start: 0, end: 0 });
                  widths[safeIdx] = { ...widths[safeIdx], end };
                  updateSingle<PolylineEntity>({ widths });
                }}
              />
            </PropRow>
            <PropRow label="Closed">
              <ToggleBtn
                checked={ent.closed}
                onChange={(closed) => updateSingle<PolylineEntity>({ closed })}
              />
            </PropRow>
            <PropRow label="Filled / Wipe">
              <ToggleBtn
                checked={Boolean(ent.filled)}
                onChange={(filled) => updateSingle<PolylineEntity>({ filled })}
                label="Fill"
              />
              <ToggleBtn
                checked={Boolean(ent.wipeout)}
                onChange={(wipeout) => updateSingle<PolylineEntity>({ wipeout })}
                label="Wipeout"
              />
            </PropRow>
            <PropRow label="Length">
              <ReadOnlyVal value={fmt(polylineLength(ent.points, ent.closed))} />
            </PropRow>
            {ent.closed && (
              <PropRow label="Area">
                <ReadOnlyVal value={fmt(polygonArea(ent.points))} />
              </PropRow>
            )}
          </PropSection>
        );
      })()}

      {single && (single.type === 'xline' || single.type === 'ray') && (() => {
        const ent = single as XLineEntity | RayEntity;
        const angDeg = ((radToDeg(Math.atan2(ent.direction.y, ent.direction.x)) % 360) + 360) % 360;
        return (
          <PropSection title={`Geometry — ${ent.type === 'ray' ? 'Ray' : 'XLine'}`}>
            <PropRow label="Base X">
              <NumField value={ent.origin.x} onCommit={(x) => updateSingle({ origin: { ...ent.origin, x } })} />
            </PropRow>
            <PropRow label="Base Y">
              <NumField value={ent.origin.y} onCommit={(y) => updateSingle({ origin: { ...ent.origin, y } })} />
            </PropRow>
            <PropRow label="Angle (°)">
              <NumField
                value={angDeg}
                onCommit={(deg) => {
                  const r = degToRad(deg);
                  updateSingle({ direction: { x: Math.cos(r), y: Math.sin(r) } });
                }}
              />
            </PropRow>
            <PropRow label="Dir Vector">
              <ReadOnlyVal value={`${fmt(ent.direction.x, 4)} , ${fmt(ent.direction.y, 4)}`} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'mline' && (() => {
        const ent = single as MLineEntity;
        const safeIdx = Math.max(0, Math.min(ent.points.length - 1, vertexIdx));
        const pt = ent.points[safeIdx] || { x: 0, y: 0 };
        return (
          <PropSection title="Geometry — Multiline" badge={`${ent.points.length} vtx`}>
            <PropRow label="Offset">
              <NumField
                value={ent.offset}
                min={0.01}
                onCommit={(offset) => updateSingle<MLineEntity>({ offset })}
              />
            </PropRow>
            <PropRow label="Closed">
              <ToggleBtn checked={ent.closed} onChange={(closed) => updateSingle<MLineEntity>({ closed })} />
            </PropRow>
            <PropRow label="Vertex">
              <button
                type="button"
                onClick={() => setVertexIdx(Math.max(0, safeIdx - 1))}
                className="w-5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px]"
              >
                ‹
              </button>
              <ReadOnlyVal value={`${safeIdx + 1} / ${ent.points.length}`} />
              <button
                type="button"
                onClick={() => setVertexIdx(Math.min(ent.points.length - 1, safeIdx + 1))}
                className="w-5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px]"
              >
                ›
              </button>
            </PropRow>
            <PropRow label="Vertex X">
              <NumField
                value={pt.x}
                onCommit={(x) =>
                  updateSingle<MLineEntity>({
                    points: ent.points.map((p, i) => (i === safeIdx ? { ...p, x } : p)),
                  })
                }
              />
            </PropRow>
            <PropRow label="Vertex Y">
              <NumField
                value={pt.y}
                onCommit={(y) =>
                  updateSingle<MLineEntity>({
                    points: ent.points.map((p, i) => (i === safeIdx ? { ...p, y } : p)),
                  })
                }
              />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'circle' && (() => {
        const ent = single as CircleEntity;
        return (
          <PropSection title="Geometry — Circle">
            <PropRow label="Center X">
              <NumField value={ent.center.x} onCommit={(x) => updateSingle<CircleEntity>({ center: { ...ent.center, x } })} />
            </PropRow>
            <PropRow label="Center Y">
              <NumField value={ent.center.y} onCommit={(y) => updateSingle<CircleEntity>({ center: { ...ent.center, y } })} />
            </PropRow>
            <PropRow label="Radius">
              <NumField value={ent.radius} min={0.0001} onCommit={(radius) => updateSingle<CircleEntity>({ radius })} />
            </PropRow>
            <PropRow label="Diameter">
              <NumField value={ent.radius * 2} min={0.0002} onCommit={(d) => updateSingle<CircleEntity>({ radius: d / 2 })} />
            </PropRow>
            <PropRow label="Circumference">
              <ReadOnlyVal value={fmt(2 * Math.PI * ent.radius)} />
            </PropRow>
            <PropRow label="Area">
              <ReadOnlyVal value={fmt(Math.PI * ent.radius * ent.radius)} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'arc' && (() => {
        const ent = single as ArcEntity;
        const startDeg = radToDeg(ent.startAngle);
        const endDeg = radToDeg(ent.endAngle);
        let sweep = ent.endAngle - ent.startAngle;
        while (sweep < 0) sweep += Math.PI * 2;
        return (
          <PropSection title="Geometry — Arc">
            <PropRow label="Center X">
              <NumField value={ent.center.x} onCommit={(x) => updateSingle<ArcEntity>({ center: { ...ent.center, x } })} />
            </PropRow>
            <PropRow label="Center Y">
              <NumField value={ent.center.y} onCommit={(y) => updateSingle<ArcEntity>({ center: { ...ent.center, y } })} />
            </PropRow>
            <PropRow label="Radius">
              <NumField value={ent.radius} min={0.0001} onCommit={(radius) => updateSingle<ArcEntity>({ radius })} />
            </PropRow>
            <PropRow label="Start angle (°)">
              <NumField value={startDeg} onCommit={(d) => updateSingle<ArcEntity>({ startAngle: degToRad(d) })} />
            </PropRow>
            <PropRow label="End angle (°)">
              <NumField value={endDeg} onCommit={(d) => updateSingle<ArcEntity>({ endAngle: degToRad(d) })} />
            </PropRow>
            <PropRow label="Total angle (°)">
              <ReadOnlyVal value={fmt(radToDeg(sweep), 2)} />
            </PropRow>
            <PropRow label="Arc length">
              <ReadOnlyVal value={fmt(ent.radius * sweep)} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'ellipse' && (() => {
        const ent = single as EllipseEntity;
        const a = Math.max(ent.rx, ent.ry);
        const b = Math.min(ent.rx, ent.ry);
        return (
          <PropSection title="Geometry — Ellipse">
            <PropRow label="Center X">
              <NumField value={ent.center.x} onCommit={(x) => updateSingle<EllipseEntity>({ center: { ...ent.center, x } })} />
            </PropRow>
            <PropRow label="Center Y">
              <NumField value={ent.center.y} onCommit={(y) => updateSingle<EllipseEntity>({ center: { ...ent.center, y } })} />
            </PropRow>
            <PropRow label="Major radius">
              <NumField value={ent.rx} min={0.0001} onCommit={(rx) => updateSingle<EllipseEntity>({ rx })} />
            </PropRow>
            <PropRow label="Minor radius">
              <NumField value={ent.ry} min={0.0001} onCommit={(ry) => updateSingle<EllipseEntity>({ ry })} />
            </PropRow>
            <PropRow label="Rotation (°)">
              <NumField value={radToDeg(ent.rotation)} onCommit={(d) => updateSingle<EllipseEntity>({ rotation: degToRad(d) })} />
            </PropRow>
            <PropRow label="Area">
              <ReadOnlyVal value={fmt(Math.PI * a * b)} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'rect' && (() => {
        const ent = single as RectEntity;
        const w = Math.abs(ent.p2.x - ent.p1.x);
        const h = Math.abs(ent.p2.y - ent.p1.y);
        const sx = ent.p2.x >= ent.p1.x ? 1 : -1;
        const sy = ent.p2.y >= ent.p1.y ? 1 : -1;
        return (
          <PropSection title="Geometry — Rectangle">
            <PropRow label="Corner 1 X/Y">
              <NumField value={ent.p1.x} onCommit={(x) => updateSingle<RectEntity>({ p1: { ...ent.p1, x } })} />
              <NumField value={ent.p1.y} onCommit={(y) => updateSingle<RectEntity>({ p1: { ...ent.p1, y } })} />
            </PropRow>
            <PropRow label="Width">
              <NumField
                value={w}
                min={0.0001}
                onCommit={(nw) => updateSingle<RectEntity>({ p2: { ...ent.p2, x: ent.p1.x + nw * sx } })}
              />
            </PropRow>
            <PropRow label="Height">
              <NumField
                value={h}
                min={0.0001}
                onCommit={(nh) => updateSingle<RectEntity>({ p2: { ...ent.p2, y: ent.p1.y + nh * sy } })}
              />
            </PropRow>
            <PropRow label="Rotation (°)">
              <NumField
                value={radToDeg(ent.rotation || 0)}
                onCommit={(d) => updateSingle<RectEntity>({ rotation: degToRad(d) })}
              />
            </PropRow>
            <PropRow label="Perimeter">
              <ReadOnlyVal value={fmt(2 * (w + h))} />
            </PropRow>
            <PropRow label="Area">
              <ReadOnlyVal value={fmt(w * h)} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'polygon' && (() => {
        const ent = single as PolygonEntity;
        const area = 0.5 * ent.sides * ent.radius * ent.radius * Math.sin((2 * Math.PI) / ent.sides);
        return (
          <PropSection title="Geometry — Polygon">
            <PropRow label="Center X/Y">
              <NumField value={ent.center.x} onCommit={(x) => updateSingle<PolygonEntity>({ center: { ...ent.center, x } })} />
              <NumField value={ent.center.y} onCommit={(y) => updateSingle<PolygonEntity>({ center: { ...ent.center, y } })} />
            </PropRow>
            <PropRow label="Sides">
              <NumField
                value={ent.sides}
                min={3}
                max={64}
                step={1}
                onCommit={(s) => updateSingle<PolygonEntity>({ sides: Math.round(s) })}
              />
            </PropRow>
            <PropRow label="Radius">
              <NumField value={ent.radius} min={0.0001} onCommit={(radius) => updateSingle<PolygonEntity>({ radius })} />
            </PropRow>
            <PropRow label="Rotation (°)">
              <NumField value={radToDeg(ent.rotation)} onCommit={(d) => updateSingle<PolygonEntity>({ rotation: degToRad(d) })} />
            </PropRow>
            <PropRow label="Mode">
              <ToggleBtn
                checked={ent.inscribed}
                onChange={(inscribed) => updateSingle<PolygonEntity>({ inscribed })}
                label={ent.inscribed ? 'Inscribed' : 'Circumscribed'}
              />
            </PropRow>
            <PropRow label="Approx Area">
              <ReadOnlyVal value={fmt(area)} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'spline' && (() => {
        const ent = single as SplineEntity;
        const safeIdx = Math.max(0, Math.min(ent.controlPoints.length - 1, vertexIdx));
        const pt = ent.controlPoints[safeIdx] || { x: 0, y: 0 };
        return (
          <PropSection title="Geometry — Spline" badge={`${ent.controlPoints.length} pts`}>
            <PropRow label="Closed">
              <ToggleBtn checked={ent.closed} onChange={(closed) => updateSingle<SplineEntity>({ closed })} />
            </PropRow>
            <PropRow label="Use Fit Points">
              <ToggleBtn
                checked={Boolean(ent.useFitPoints)}
                onChange={(useFitPoints) => updateSingle<SplineEntity>({ useFitPoints })}
              />
            </PropRow>
            <PropRow label="Control Point">
              <button
                type="button"
                onClick={() => setVertexIdx(Math.max(0, safeIdx - 1))}
                className="w-5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px]"
              >
                ‹
              </button>
              <ReadOnlyVal value={`${safeIdx + 1} / ${ent.controlPoints.length}`} />
              <button
                type="button"
                onClick={() => setVertexIdx(Math.min(ent.controlPoints.length - 1, safeIdx + 1))}
                className="w-5 h-5 rounded border border-[var(--cm-border)] bg-[var(--cm-surface-muted)] text-[10px]"
              >
                ›
              </button>
            </PropRow>
            <PropRow label="Point X / Y">
              <NumField
                value={pt.x}
                onCommit={(x) =>
                  updateSingle<SplineEntity>({
                    controlPoints: ent.controlPoints.map((p, i) => (i === safeIdx ? { ...p, x } : p)),
                  })
                }
              />
              <NumField
                value={pt.y}
                onCommit={(y) =>
                  updateSingle<SplineEntity>({
                    controlPoints: ent.controlPoints.map((p, i) => (i === safeIdx ? { ...p, y } : p)),
                  })
                }
              />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'point' && (() => {
        const ent = single as PointEntity;
        return (
          <PropSection title="Geometry — Point">
            <PropRow label="Position X">
              <NumField value={ent.position.x} onCommit={(x) => updateSingle<PointEntity>({ position: { ...ent.position, x } })} />
            </PropRow>
            <PropRow label="Position Y">
              <NumField value={ent.position.y} onCommit={(y) => updateSingle<PointEntity>({ position: { ...ent.position, y } })} />
            </PropRow>
            <PropRow label="Defpoint">
              <ToggleBtn
                checked={Boolean(ent.isDefpoint)}
                onChange={(isDefpoint) => updateSingle<PointEntity>({ isDefpoint })}
              />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && (single.type === 'text' || single.type === 'mtext') && (() => {
        const ent = single as TextEntity | MTextEntity;
        const isM = ent.type === 'mtext';
        return (
          <PropSection title={`Text — ${isM ? 'MText' : 'Single Line'}`}>
            <div className="p-2">
              <textarea
                rows={isM ? 3 : 2}
                value={ent.text}
                onChange={(e) => updateSingle({ text: e.target.value })}
                className="w-full p-1.5 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[10.5px] font-mono-cad text-[var(--cm-text)] focus:outline-none focus:border-[var(--cm-accent)]"
              />
            </div>
            <PropRow label="Style">
              <select
                value={ent.styleId}
                onChange={(e) => updateSingle({ styleId: e.target.value })}
                className={selectCls}
              >
                {doc.textStyles.map((ts) => (
                  <option key={ts.id} value={ts.id}>
                    {ts.name}
                  </option>
                ))}
              </select>
            </PropRow>
            <PropRow label="Justify">
              <select
                value={ent.justify || 'BL'}
                onChange={(e) => updateSingle({ justify: e.target.value as TextJustifyCode })}
                className={selectCls}
              >
                {JUSTIFY_CODES.map((jc) => (
                  <option key={jc} value={jc}>
                    {jc}
                  </option>
                ))}
              </select>
            </PropRow>
            <PropRow label="Height">
              <NumField value={ent.height} min={0.01} onCommit={(height) => updateSingle({ height })} />
            </PropRow>
            {isM && (
              <PropRow label="Defined width">
                <NumField
                  value={(ent as MTextEntity).width}
                  min={0}
                  onCommit={(width) => updateSingle<MTextEntity>({ width })}
                />
              </PropRow>
            )}
            <PropRow label="Rotation (°)">
              <NumField value={ent.rotation} onCommit={(rotation) => updateSingle({ rotation })} />
            </PropRow>
            <PropRow label="Width factor">
              <NumField
                value={ent.widthFactor ?? 1}
                min={0.1}
                max={10}
                step={0.05}
                onCommit={(widthFactor) => updateSingle({ widthFactor })}
              />
            </PropRow>
            <PropRow label="Oblique (°)">
              <NumField
                value={ent.obliqueAngle ?? 0}
                min={-75}
                max={75}
                onCommit={(obliqueAngle) => updateSingle({ obliqueAngle })}
              />
            </PropRow>
            {isM ? (
              <>
                <PropRow label="Line spacing">
                  <NumField
                    value={(ent as MTextEntity).lineSpacingFactor ?? 1}
                    min={0.5}
                    max={4}
                    step={0.05}
                    onCommit={(lineSpacingFactor) => updateSingle<MTextEntity>({ lineSpacingFactor })}
                  />
                </PropRow>
                <PropRow label="BG Mask">
                  <ToggleBtn
                    checked={Boolean((ent as MTextEntity).backgroundMask)}
                    onChange={(backgroundMask) => updateSingle<MTextEntity>({ backgroundMask })}
                  />
                </PropRow>
              </>
            ) : (
              <PropRow label="Flip">
                <ToggleBtn
                  checked={Boolean((ent as TextEntity).backwards)}
                  onChange={(backwards) => updateSingle<TextEntity>({ backwards })}
                  label="Back"
                />
                <ToggleBtn
                  checked={Boolean((ent as TextEntity).upsideDown)}
                  onChange={(upsideDown) => updateSingle<TextEntity>({ upsideDown })}
                  label="Invert"
                />
              </PropRow>
            )}
            <PropRow label="Position X/Y">
              <NumField value={ent.position.x} onCommit={(x) => updateSingle({ position: { ...ent.position, x } })} />
              <NumField value={ent.position.y} onCommit={(y) => updateSingle({ position: { ...ent.position, y } })} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'attdef' && (() => {
        const ent = single as AttDefEntity;
        return (
          <PropSection title="Attribute Definition">
            <PropRow label="Tag">
              <input value={ent.tag} onChange={(e) => updateSingle<AttDefEntity>({ tag: e.target.value })} className={textCls} />
            </PropRow>
            <PropRow label="Prompt">
              <input value={ent.prompt} onChange={(e) => updateSingle<AttDefEntity>({ prompt: e.target.value })} className={textCls} />
            </PropRow>
            <PropRow label="Default">
              <input value={ent.defaultValue} onChange={(e) => updateSingle<AttDefEntity>({ defaultValue: e.target.value })} className={textCls} />
            </PropRow>
            <PropRow label="Height">
              <NumField value={ent.height} min={0.01} onCommit={(height) => updateSingle<AttDefEntity>({ height })} />
            </PropRow>
            <PropRow label="Rotation (°)">
              <NumField value={ent.rotation} onCommit={(rotation) => updateSingle<AttDefEntity>({ rotation })} />
            </PropRow>
            <PropRow label="Flags">
              <ToggleBtn checked={Boolean(ent.invisible)} onChange={(invisible) => updateSingle<AttDefEntity>({ invisible })} label="Invis" />
              <ToggleBtn checked={Boolean(ent.constant)} onChange={(constant) => updateSingle<AttDefEntity>({ constant })} label="Const" />
              <ToggleBtn checked={Boolean(ent.lockPosition)} onChange={(lockPosition) => updateSingle<AttDefEntity>({ lockPosition })} label="Lock" />
            </PropRow>
            <PropRow label="Position X/Y">
              <NumField value={ent.position.x} onCommit={(x) => updateSingle<AttDefEntity>({ position: { ...ent.position, x } })} />
              <NumField value={ent.position.y} onCommit={(y) => updateSingle<AttDefEntity>({ position: { ...ent.position, y } })} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'dimension' && (() => {
        const ent = single as DimensionEntity;
        const measured = computeDimensionMeasurement(ent);
        return (
          <PropSection title={`Dimension — ${ent.subtype}`}>
            <PropRow label="Measurement">
              <ReadOnlyVal value={fmt(measured, ent.precision ?? 2)} />
            </PropRow>
            <PropRow label="Text override">
              <input
                value={ent.overrideText ?? ''}
                placeholder="<> (auto)"
                onChange={(e) =>
                  updateSingle<DimensionEntity>({ overrideText: e.target.value || undefined })
                }
                className={textCls}
              />
            </PropRow>
            <PropRow label="Dim style">
              <select
                value={ent.styleId}
                onChange={(e) => updateSingle<DimensionEntity>({ styleId: e.target.value })}
                className={selectCls}
              >
                {doc.dimStyles.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {ds.name}
                  </option>
                ))}
              </select>
            </PropRow>
            <PropRow label="Prefix / Suffix">
              <input
                value={ent.textPrefix ?? ''}
                placeholder="Pre"
                onChange={(e) => updateSingle<DimensionEntity>({ textPrefix: e.target.value || undefined })}
                className={textCls}
              />
              <input
                value={ent.textSuffix ?? ''}
                placeholder="Suf"
                onChange={(e) => updateSingle<DimensionEntity>({ textSuffix: e.target.value || undefined })}
                className={textCls}
              />
            </PropRow>
            <PropRow label="Overall scale">
              <NumField
                value={ent.overallScale ?? 1}
                min={0.01}
                step={0.1}
                onCommit={(overallScale) => updateSingle<DimensionEntity>({ overallScale })}
              />
            </PropRow>
            <PropRow label="Text height">
              <NumField
                value={ent.textHeight ?? 2.5}
                min={0.01}
                onCommit={(textHeight) => updateSingle<DimensionEntity>({ textHeight })}
              />
            </PropRow>
            <PropRow label="Arrow size">
              <NumField
                value={ent.arrowSize ?? 2.5}
                min={0.01}
                onCommit={(arrowSize) => updateSingle<DimensionEntity>({ arrowSize })}
              />
            </PropRow>
            <PropRow label="Arrow 1 / 2">
              <select
                value={ent.arrowStyle || 'closed'}
                onChange={(e) => updateSingle<DimensionEntity>({ arrowStyle: e.target.value as DimensionArrowStyle })}
                className={selectCls}
              >
                {ARROW_STYLES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <select
                value={ent.arrowStyle2 || ent.arrowStyle || 'closed'}
                onChange={(e) => updateSingle<DimensionEntity>({ arrowStyle2: e.target.value as DimensionArrowStyle })}
                className={selectCls}
              >
                {ARROW_STYLES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </PropRow>
            <PropRow label="Precision">
              <NumField
                value={ent.precision ?? 2}
                min={0}
                max={8}
                step={1}
                onCommit={(p) => updateSingle<DimensionEntity>({ precision: Math.round(p) })}
              />
            </PropRow>
            <PropRow label="Text Pos">
              <select
                value={ent.textPlacement || 'above'}
                onChange={(e) =>
                  updateSingle<DimensionEntity>({ textPlacement: e.target.value as 'above' | 'centered' | 'below' })
                }
                className={selectCls}
              >
                <option value="above">Above</option>
                <option value="centered">Centered</option>
                <option value="below">Below</option>
              </select>
            </PropRow>
            <PropRow label="Suppress Ext">
              <ToggleBtn checked={Boolean(ent.suppressExtLine1)} onChange={(v) => updateSingle<DimensionEntity>({ suppressExtLine1: v })} label="Ext 1" />
              <ToggleBtn checked={Boolean(ent.suppressExtLine2)} onChange={(v) => updateSingle<DimensionEntity>({ suppressExtLine2: v })} label="Ext 2" />
            </PropRow>
            <PropRow label="Suppress Dim">
              <ToggleBtn checked={Boolean(ent.suppressDimLine1)} onChange={(v) => updateSingle<DimensionEntity>({ suppressDimLine1: v })} label="Dim 1" />
              <ToggleBtn checked={Boolean(ent.suppressDimLine2)} onChange={(v) => updateSingle<DimensionEntity>({ suppressDimLine2: v })} label="Dim 2" />
            </PropRow>
            <PropRow label="Tolerance">
              <select
                value={ent.toleranceMode || 'none'}
                onChange={(e) =>
                  updateSingle<DimensionEntity>({
                    toleranceMode: e.target.value as 'none' | 'symmetrical' | 'deviation' | 'limits',
                  })
                }
                className={selectCls}
              >
                <option value="none">None</option>
                <option value="symmetrical">Symmetrical</option>
                <option value="deviation">Deviation</option>
                <option value="limits">Limits</option>
              </select>
            </PropRow>
            {ent.toleranceMode && ent.toleranceMode !== 'none' && (
              <PropRow label="Tol + / −">
                <NumField value={ent.toleranceUpper ?? 0.05} step={0.01} onCommit={(toleranceUpper) => updateSingle<DimensionEntity>({ toleranceUpper })} />
                <NumField value={ent.toleranceLower ?? 0.05} step={0.01} onCommit={(toleranceLower) => updateSingle<DimensionEntity>({ toleranceLower })} />
              </PropRow>
            )}
            <PropRow label="Alt Units">
              <ToggleBtn
                checked={Boolean(ent.alternateUnits)}
                onChange={(alternateUnits) => updateSingle<DimensionEntity>({ alternateUnits })}
              />
            </PropRow>
            <PropRow label="Colors">
              <ColorField value={ent.textColor} onChange={(textColor) => updateSingle<DimensionEntity>({ textColor })} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'leader' && (() => {
        const ent = single as LeaderEntity;
        return (
          <PropSection title="Multileader">
            <div className="p-2">
              <textarea
                rows={2}
                value={ent.text}
                onChange={(e) => updateSingle<LeaderEntity>({ text: e.target.value })}
                className="w-full p-1.5 rounded bg-[var(--cm-surface-muted)] border border-[var(--cm-border)] text-[10.5px] font-mono-cad text-[var(--cm-text)]"
              />
            </div>
            <PropRow label="Leader type">
              <select
                value={ent.leaderType || 'straight'}
                onChange={(e) => updateSingle<LeaderEntity>({ leaderType: e.target.value as LeaderLineType })}
                className={selectCls}
              >
                <option value="straight">Straight</option>
                <option value="spline">Spline</option>
                <option value="none">None</option>
              </select>
            </PropRow>
            <PropRow label="Content type">
              <select
                value={ent.contentType || 'mtext'}
                onChange={(e) => updateSingle<LeaderEntity>({ contentType: e.target.value as 'mtext' | 'block' | 'none' })}
                className={selectCls}
              >
                <option value="mtext">MText</option>
                <option value="block">Block / Tag</option>
                <option value="none">None</option>
              </select>
            </PropRow>
            {ent.contentType === 'block' && (
              <PropRow label="Tag shape">
                <select
                  value={ent.tagShape || 'circle'}
                  onChange={(e) => updateSingle<LeaderEntity>({ tagShape: e.target.value as LeaderTagShape })}
                  className={selectCls}
                >
                  {['circle', 'hexagon', 'square', 'triangle', 'diamond', 'slot', 'block'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </PropRow>
            )}
            <PropRow label="Arrowhead">
              <select
                value={ent.arrowStyle || 'closed'}
                onChange={(e) => updateSingle<LeaderEntity>({ arrowStyle: e.target.value as DimensionArrowStyle })}
                className={selectCls}
              >
                {ARROW_STYLES.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </PropRow>
            <PropRow label="Arrow / Text H">
              <NumField value={ent.arrowSize ?? 2.5} min={0.01} onCommit={(arrowSize) => updateSingle<LeaderEntity>({ arrowSize })} />
              <NumField value={ent.textHeight} min={0.01} onCommit={(textHeight) => updateSingle<LeaderEntity>({ textHeight })} />
            </PropRow>
            <PropRow label="Dogleg len">
              <NumField value={ent.doglegLength ?? 4} min={0} onCommit={(doglegLength) => updateSingle<LeaderEntity>({ doglegLength })} />
            </PropRow>
            <PropRow label="Attachment">
              <select
                value={ent.textAttachment || 'middle'}
                onChange={(e) => updateSingle<LeaderEntity>({ textAttachment: e.target.value as LeaderAttachmentMode })}
                className={selectCls}
              >
                {['top', 'middle', 'bottom', 'underline_top', 'underline_bottom'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </PropRow>
            <PropRow label="Frame">
              <select
                value={ent.frameStyle || 'none'}
                onChange={(e) => updateSingle<LeaderEntity>({ frameStyle: e.target.value as LeaderFrameStyle })}
                className={selectCls}
              >
                {['none', 'rect', 'rounded', 'capsule'].map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </PropRow>
            <PropRow label="Format">
              <ToggleBtn checked={Boolean(ent.fontBold)} onChange={(fontBold) => updateSingle<LeaderEntity>({ fontBold })} label="B" />
              <ToggleBtn checked={Boolean(ent.fontItalic)} onChange={(fontItalic) => updateSingle<LeaderEntity>({ fontItalic })} label="I" />
              <ToggleBtn checked={Boolean(ent.fontUnderline)} onChange={(fontUnderline) => updateSingle<LeaderEntity>({ fontUnderline })} label="U" />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'hatch' && (() => {
        const ent = single as HatchEntity;
        const isGrad = ent.pattern === 'GRADIENT';
        return (
          <PropSection title="Pattern — Hatch">
            <PropRow label="Pattern">
              <select
                value={ent.pattern}
                onChange={(e) => updateSingle<HatchEntity>({ pattern: e.target.value as HatchPatternName })}
                className={selectCls}
              >
                {HATCH_PATTERN_CATALOG.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </PropRow>
            <PropRow label="Scale">
              <NumField value={ent.scale} min={0.01} step={0.1} onCommit={(scale) => updateSingle<HatchEntity>({ scale })} />
            </PropRow>
            <PropRow label="Angle (°)">
              <NumField value={ent.angle} onCommit={(angle) => updateSingle<HatchEntity>({ angle })} />
            </PropRow>
            <PropRow label="Double hatch">
              <ToggleBtn checked={Boolean(ent.doubleHatch)} onChange={(doubleHatch) => updateSingle<HatchEntity>({ doubleHatch })} />
            </PropRow>
            <PropRow label="Associative">
              <ToggleBtn checked={Boolean(ent.associative)} onChange={(associative) => updateSingle<HatchEntity>({ associative })} />
            </PropRow>
            <PropRow label="Origin X/Y">
              <NumField
                value={ent.origin?.x ?? 0}
                onCommit={(x) => updateSingle<HatchEntity>({ origin: { x, y: ent.origin?.y ?? 0 } })}
              />
              <NumField
                value={ent.origin?.y ?? 0}
                onCommit={(y) => updateSingle<HatchEntity>({ origin: { x: ent.origin?.x ?? 0, y } })}
              />
            </PropRow>
            <PropRow label="BG Color">
              <ColorField
                value={ent.backgroundColor}
                allowByLayer={false}
                onChange={(backgroundColor) => updateSingle<HatchEntity>({ backgroundColor: backgroundColor || undefined })}
              />
            </PropRow>
            {isGrad && (
              <>
                <PropRow label="Gradient">
                  <select
                    value={ent.gradientType || 'linear'}
                    onChange={(e) => updateSingle<HatchEntity>({ gradientType: e.target.value as HatchGradientType })}
                    className={selectCls}
                  >
                    {GRADIENT_TYPES.map((gt) => <option key={gt} value={gt}>{gt}</option>)}
                  </select>
                </PropRow>
                <PropRow label="Grad Colors">
                  <ColorField value={ent.gradientColor1 || '#38bdf8'} allowByLayer={false} onChange={(gradientColor1) => updateSingle<HatchEntity>({ gradientColor1 })} />
                  <ColorField value={ent.gradientColor2 || '#0f172a'} allowByLayer={false} onChange={(gradientColor2) => updateSingle<HatchEntity>({ gradientColor2 })} />
                </PropRow>
              </>
            )}
            <PropRow label="Area">
              <ReadOnlyVal value={fmt(computeHatchNetArea(ent))} />
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'table' && (() => {
        const ent = single as TableEntity;
        const rIdx = Math.max(0, Math.min(ent.rows - 1, tableRowIdx));
        const cIdx = Math.max(0, Math.min(ent.cols - 1, tableColIdx));
        const cellKey = `${rIdx}:${cIdx}`;
        const cellVal = ent.cells[rIdx]?.[cIdx] ?? '';
        return (
          <PropSection title="Table" badge={`${ent.rows}×${ent.cols}`}>
            <PropRow label="Position X/Y">
              <NumField value={ent.position.x} onCommit={(x) => updateSingle<TableEntity>({ position: { ...ent.position, x } })} />
              <NumField value={ent.position.y} onCommit={(y) => updateSingle<TableEntity>({ position: { ...ent.position, y } })} />
            </PropRow>
            <PropRow label="Rotation (°)">
              <NumField value={ent.rotation ?? 0} onCommit={(rotation) => updateSingle<TableEntity>({ rotation })} />
            </PropRow>
            <PropRow label="Text height">
              <NumField value={ent.textHeight} min={0.1} onCommit={(textHeight) => updateSingle<TableEntity>({ textHeight })} />
            </PropRow>
            <PropRow label="Title / Header">
              <ToggleBtn checked={Boolean(ent.titleRow)} onChange={(titleRow) => updateSingle<TableEntity>({ titleRow })} label="Title" />
              <ToggleBtn checked={Boolean(ent.headerRow)} onChange={(headerRow) => updateSingle<TableEntity>({ headerRow })} label="Header" />
            </PropRow>
            <PropRow label="Row / Col">
              <NumField value={rIdx + 1} min={1} max={ent.rows} step={1} onCommit={(r) => setTableRowIdx(Math.round(r) - 1)} />
              <NumField value={cIdx + 1} min={1} max={ent.cols} step={1} onCommit={(c) => setTableColIdx(Math.round(c) - 1)} />
            </PropRow>
            <PropRow label="Row H / Col W">
              <NumField
                value={ent.rowHeights[rIdx] ?? 10}
                min={1}
                onCommit={(h) => {
                  const rowHeights = [...ent.rowHeights];
                  rowHeights[rIdx] = h;
                  updateSingle<TableEntity>({ rowHeights });
                }}
              />
              <NumField
                value={ent.colWidths[cIdx] ?? 30}
                min={1}
                onCommit={(w) => {
                  const colWidths = [...ent.colWidths];
                  colWidths[cIdx] = w;
                  updateSingle<TableEntity>({ colWidths });
                }}
              />
            </PropRow>
            <PropRow label={`Cell (${rIdx + 1},${cIdx + 1})`}>
              <input
                value={cellVal}
                onChange={(e) => {
                  const cells = ent.cells.map((row, ri) =>
                    ri === rIdx ? row.map((v, ci) => (ci === cIdx ? e.target.value : v)) : row
                  );
                  updateSingle<TableEntity>({ cells });
                }}
                className={textCls}
              />
            </PropRow>
            <PropRow label="Cell align">
              <select
                value={ent.cellAlignments?.[cellKey] || 'left'}
                onChange={(e) =>
                  updateSingle<TableEntity>({
                    cellAlignments: {
                      ...(ent.cellAlignments || {}),
                      [cellKey]: e.target.value as 'left' | 'center' | 'right',
                    },
                  })
                }
                className={selectCls}
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </PropRow>
          </PropSection>
        );
      })()}

      {single && single.type === 'blockref' && (() => {
        const ent = single as BlockRefEntity;
        const blkDef = doc.blocks[ent.blockName];
        const attrKeys = Object.keys(ent.attributes || {});
        return (
          <PropSection title={`Block — ${ent.blockName}`}>
            <PropRow label="Position X">
              <NumField value={ent.position.x} onCommit={(x) => updateSingle<BlockRefEntity>({ position: { ...ent.position, x } })} />
            </PropRow>
            <PropRow label="Position Y">
              <NumField value={ent.position.y} onCommit={(y) => updateSingle<BlockRefEntity>({ position: { ...ent.position, y } })} />
            </PropRow>
            <PropRow label="Scale X">
              <NumField
                value={ent.scaleX}
                onCommit={(sx) =>
                  updateSingle<BlockRefEntity>(
                    lockUniformScale ? { scaleX: sx, scaleY: sx } : { scaleX: sx }
                  )
                }
              />
            </PropRow>
            <PropRow label="Scale Y">
              <NumField
                value={ent.scaleY}
                onCommit={(sy) =>
                  updateSingle<BlockRefEntity>(
                    lockUniformScale ? { scaleX: sy, scaleY: sy } : { scaleY: sy }
                  )
                }
              />
            </PropRow>
            <PropRow label="Uniform scale">
              <ToggleBtn checked={lockUniformScale} onChange={setLockUniformScale} />
            </PropRow>
            <PropRow label="Rotation (°)">
              <NumField value={ent.rotation} onCommit={(rotation) => updateSingle<BlockRefEntity>({ rotation })} />
            </PropRow>
            <PropRow label="Flip X / Y">
              <ToggleBtn checked={Boolean(ent.flipX)} onChange={(flipX) => updateSingle<BlockRefEntity>({ flipX })} label="Flip X" />
              <ToggleBtn checked={Boolean(ent.flipY)} onChange={(flipY) => updateSingle<BlockRefEntity>({ flipY })} label="Flip Y" />
            </PropRow>
            {blkDef?.visibilityStates && blkDef.visibilityStates.length > 0 && (
              <PropRow label="Visibility">
                <select
                  value={ent.visibilityState || blkDef.visibilityStates[0]}
                  onChange={(e) => updateSingle<BlockRefEntity>({ visibilityState: e.target.value })}
                  className={selectCls}
                >
                  {blkDef.visibilityStates.map((vs) => (
                    <option key={vs} value={vs}>
                      {vs}
                    </option>
                  ))}
                </select>
              </PropRow>
            )}
            {attrKeys.map((tag) => (
              <PropRow key={tag} label={tag}>
                <input
                  value={ent.attributes?.[tag] ?? ''}
                  onChange={(e) =>
                    updateSingle<BlockRefEntity>({
                      attributes: { ...(ent.attributes || {}), [tag]: e.target.value },
                    })
                  }
                  className={textCls}
                />
              </PropRow>
            ))}
          </PropSection>
        );
      })()}

      {/* Multi-Selection Batch Geometry Controls */}
      {!single && activeEntities.length > 1 && (() => {
        const firstType = activeEntities[0].type;
        const allSameType = activeEntities.every((e) => e.type === firstType);
        if (!allSameType) return null;

        if (firstType === 'circle') {
          const circles = activeEntities as CircleEntity[];
          return (
            <PropSection title={`Batch Geometry — ${circles.length} Circles`}>
              <PropRow label="Radius">
                <NumField
                  value={circles[0].radius}
                  min={0.0001}
                  onCommit={(radius) => updateActive((e) => ({ ...(e as CircleEntity), radius }))}
                />
              </PropRow>
              <PropRow label="Diameter">
                <NumField
                  value={circles[0].radius * 2}
                  min={0.0002}
                  onCommit={(d) => updateActive((e) => ({ ...(e as CircleEntity), radius: d / 2 }))}
                />
              </PropRow>
            </PropSection>
          );
        }
        if (firstType === 'arc') {
          const arcs = activeEntities as ArcEntity[];
          return (
            <PropSection title={`Batch Geometry — ${arcs.length} Arcs`}>
              <PropRow label="Radius">
                <NumField
                  value={arcs[0].radius}
                  min={0.0001}
                  onCommit={(radius) => updateActive((e) => ({ ...(e as ArcEntity), radius }))}
                />
              </PropRow>
            </PropSection>
          );
        }
        if (firstType === 'text' || firstType === 'mtext') {
          const texts = activeEntities as Array<TextEntity | MTextEntity>;
          return (
            <PropSection title={`Batch Text — ${texts.length} Objects`}>
              <PropRow label="Style">
                <select
                  value={texts[0].styleId}
                  onChange={(e) =>
                    updateActive((ent) => ({ ...(ent as TextEntity | MTextEntity), styleId: e.target.value }))
                  }
                  className={selectCls}
                >
                  {doc.textStyles.map((ts) => (
                    <option key={ts.id} value={ts.id}>{ts.name}</option>
                  ))}
                </select>
              </PropRow>
              <PropRow label="Height">
                <NumField
                  value={texts[0].height}
                  min={0.01}
                  onCommit={(height) =>
                    updateActive((ent) => ({ ...(ent as TextEntity | MTextEntity), height }))
                  }
                />
              </PropRow>
              <PropRow label="Rotation (°)">
                <NumField
                  value={texts[0].rotation}
                  onCommit={(rotation) =>
                    updateActive((ent) => ({ ...(ent as TextEntity | MTextEntity), rotation }))
                  }
                />
              </PropRow>
              <PropRow label="Width factor">
                <NumField
                  value={texts[0].widthFactor ?? 1}
                  min={0.1}
                  max={10}
                  step={0.05}
                  onCommit={(widthFactor) =>
                    updateActive((ent) => ({ ...(ent as TextEntity | MTextEntity), widthFactor }))
                  }
                />
              </PropRow>
            </PropSection>
          );
        }
        if (firstType === 'hatch') {
          const hatches = activeEntities as HatchEntity[];
          return (
            <PropSection title={`Batch Hatch — ${hatches.length} Objects`}>
              <PropRow label="Pattern">
                <select
                  value={hatches[0].pattern}
                  onChange={(e) =>
                    updateActive((ent) => ({ ...(ent as HatchEntity), pattern: e.target.value as HatchPatternName }))
                  }
                  className={selectCls}
                >
                  {HATCH_PATTERN_CATALOG.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </PropRow>
              <PropRow label="Scale">
                <NumField
                  value={hatches[0].scale}
                  min={0.01}
                  step={0.1}
                  onCommit={(scale) => updateActive((ent) => ({ ...(ent as HatchEntity), scale }))}
                />
              </PropRow>
              <PropRow label="Angle (°)">
                <NumField
                  value={hatches[0].angle}
                  onCommit={(angle) => updateActive((ent) => ({ ...(ent as HatchEntity), angle }))}
                />
              </PropRow>
            </PropSection>
          );
        }
        if (firstType === 'dimension') {
          const dims = activeEntities as DimensionEntity[];
          return (
            <PropSection title={`Batch Dimension — ${dims.length} Objects`}>
              <PropRow label="Dim style">
                <select
                  value={dims[0].styleId}
                  onChange={(e) =>
                    updateActive((ent) => ({ ...(ent as DimensionEntity), styleId: e.target.value }))
                  }
                  className={selectCls}
                >
                  {doc.dimStyles.map((ds) => (
                    <option key={ds.id} value={ds.id}>{ds.name}</option>
                  ))}
                </select>
              </PropRow>
              <PropRow label="Overall scale">
                <NumField
                  value={dims[0].overallScale ?? 1}
                  min={0.01}
                  step={0.1}
                  onCommit={(overallScale) => updateActive((ent) => ({ ...(ent as DimensionEntity), overallScale }))}
                />
              </PropRow>
              <PropRow label="Text height">
                <NumField
                  value={dims[0].textHeight ?? 2.5}
                  min={0.01}
                  onCommit={(textHeight) => updateActive((ent) => ({ ...(ent as DimensionEntity), textHeight }))}
                />
              </PropRow>
              <PropRow label="Arrow size">
                <NumField
                  value={dims[0].arrowSize ?? 2.5}
                  min={0.01}
                  onCommit={(arrowSize) => updateActive((ent) => ({ ...(ent as DimensionEntity), arrowSize }))}
                />
              </PropRow>
            </PropSection>
          );
        }
        if (firstType === 'blockref') {
          const brs = activeEntities as BlockRefEntity[];
          return (
            <PropSection title={`Batch Block — ${brs.length} Objects`}>
              <PropRow label="Scale X / Y">
                <NumField
                  value={brs[0].scaleX}
                  onCommit={(sx) =>
                    updateActive((ent) => ({
                      ...(ent as BlockRefEntity),
                      scaleX: sx,
                      ...(lockUniformScale ? { scaleY: sx } : {}),
                    }))
                  }
                />
                <NumField
                  value={brs[0].scaleY}
                  onCommit={(sy) =>
                    updateActive((ent) => ({
                      ...(ent as BlockRefEntity),
                      scaleY: sy,
                      ...(lockUniformScale ? { scaleX: sy } : {}),
                    }))
                  }
                />
              </PropRow>
              <PropRow label="Rotation (°)">
                <NumField
                  value={brs[0].rotation}
                  onCommit={(rotation) => updateActive((ent) => ({ ...(ent as BlockRefEntity), rotation }))}
                />
              </PropRow>
            </PropSection>
          );
        }
        if (firstType === 'polyline' || firstType === 'spline' || firstType === 'mline') {
          const polys = activeEntities as Array<PolylineEntity | SplineEntity | MLineEntity>;
          return (
            <PropSection title={`Batch ${TYPE_LABELS[firstType]} — ${polys.length}`}>
              <PropRow label="Closed">
                <ToggleBtn
                  checked={polys.every((p) => p.closed)}
                  onChange={(closed) =>
                    updateActive((ent) => ({ ...(ent as PolylineEntity | SplineEntity | MLineEntity), closed }))
                  }
                />
              </PropRow>
            </PropSection>
          );
        }
        return null;
      })()}

      {/* Quick Modify / Transform Actions */}
      <PropSection title="Quick Transform" defaultOpen={false}>
        <div className="p-2 grid grid-cols-4 gap-1">
          {(['MOVE', 'COPY', 'ROTATE', 'MIRROR', 'SCALE', 'OFFSET', 'EXPLODE', 'MATCHPROP'] as CadCommandId[]).map(
            (cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => onExecuteCommand(cmd)}
                className="h-6 rounded bg-[var(--cm-surface-muted)] hover:bg-[var(--cm-surface-hover)] border border-[var(--cm-border)] text-[9.5px] font-medium text-[var(--cm-text)] truncate px-1"
                title={cmd}
              >
                {cmd === 'MATCHPROP' ? 'Match' : cmd[0] + cmd.slice(1).toLowerCase()}
              </button>
            )
          )}
        </div>
      </PropSection>
    </div>
  );
};
