import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Snowflake,
  Plus,
  Trash2,
  Check,
  Search,
  Crosshair,
  Box,
  Layers,
  Sliders,
  Compass,
  FolderSearch,
  Combine,
  CheckSquare,
  Square,
  Sparkles,
  GripHorizontal,
  PanelLeft,
  PanelRight,
  ExternalLink,
  X,
  Printer,
  Link2,
  MessageSquare,
  Users,
  Tag,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  LayoutGrid,
  Mountain,
} from 'lucide-react';
import {
  DEFAULT_CIVIL3D_WORLD_SETTINGS,
  computeCivilTerrainStats,
  resolveCivil3DSettings,
} from '../engine/civil3dWorld';
import {
  formatViewportScaleLabel,
  getDocumentViewportScales,
} from '../engine/multiViewport';
import { ViewportScaleConfigModal, ViewportScaleDropdown } from './ViewportScaleModal';
import {
  formatDimensionText,
  getEntityGeometricSummary,
  getSelectionGeometricSummary,
  polarPoint,
  radToDeg,
  degToRad,
  dist,
  resolveEffectiveDimStyle,
  addBranchToLeader,
  removeBranchFromLeader,
} from '../engine/math';
import {
  bindXrefAsBlock,
  createGroupFromIds,
} from '../engine/drawingTools';
import {
  applyLeaderAnglePresetToEntity,
  applyStyleToLeaderEntity,
  LEADER_ANGLE_PRESETS,
  LEADER_TEXT_ROTATION_PRESETS,
  resolveEffectiveFrameStyle,
  resolveLeaderLandingSide,
} from '../engine/leaderGeometry';
import { PAPER_DIMENSIONS_MM } from '../engine/pdfPrint';
import {
  UNIT_LIST,
  convertDocumentUnits,
  formatAngleValue,
  formatDualArea,
  formatDualLength,
  formatLinearValue,
  getUnitDefinition,
} from '../engine/units';
import type { CadCommandId } from '../engine/commands';
import type { ActiveCadSystemModal } from './CadSystemModals';
import {
  GRADIENT_PRESET_CATALOG,
  HATCH_CATEGORIES,
  HATCH_PATTERN_CATALOG,
} from '../engine/hatchPatterns';
import {
  CAD_3D_MATERIAL_PRESETS,
  computeSolidGeometricMetrics,
} from '../engine/solid3d';
import { ArrowStylePicker } from './ArrowStylePicker';
import { getArrowStyleLabel } from '../engine/arrowheads';
import type {
  AngularUnitFormat,
  BlockCategory,
  BlockDefinition,
  Cad3DMaterialPreset,
  Cad3DViewPreset,
  CadEntity,
  DimensionArrowStyle,
  DimensionCenterMarkMode,
  DimensionEntity,
  DimensionFitMode,
  DimensionStyle,
  DimensionToleranceMode,
  DraftingSettings,
  DrawingDocument,
  HatchPatternName,
  Layer,
  LeaderAttachmentMode,
  LeaderEntity,
  LeaderFrameStyle,
  LeaderLineType,
  LeaderPrefixSuffixMode,
  LeaderTagShape,
  LinearUnitFormat,
  LinetypeName,
  MLeaderStyle,
  PaperSizeName,
  PaperViewport,
  Point2D,
  Solid3DEntity,
  TextJustifyCode,
  TextStyle,
  UnitName,
  VisualStyleId,
  WorkspaceModuleMode,
} from '../engine/types';
import { getDocumentBBox } from '../engine/math';
import {
  computeBlockInsertUnitFactor,
  inferBlockUnitInfo,
  installUniversalPresetBlocks,
  UNIVERSAL_BLOCK_CATEGORIES,
} from '../engine/templates';

export type RightPanelTab =
  | 'layers'
  | 'properties'
  | 'blocks'
  | 'groups'
  | 'xrefs'
  | 'markups'
  | 'design'
  | 'explorer'
  | 'civil3d';

interface RightPanelsProps {
  doc: DrawingDocument;
  activeTab: RightPanelTab;
  onChangeTab: (tab: RightPanelTab) => void;
  selectedIds: Set<string>;
  onSelectIds: (ids: Set<string>) => void;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onInsertBlock: (blockName: string, scale: number, rotation: number) => void;
  onCreateBlockFromSelection: () => void;
  onImportBlockFromFile?: () => void;
  onZoomToEntity: (entity: CadEntity) => void;
  onClose?: () => void;
  multiSelectMode?: boolean;
  onToggleMultiSelect?: () => void;
  onSelectSimilar?: () => void;
  onJoinSelection?: () => void;
  onOpenUnits?: () => void;
  onOpenDimStyle?: () => void;
  onOpenSystemModal?: (modal: Exclude<ActiveCadSystemModal, null>, opts?: { entityId?: string; blockName?: string }) => void;
  onRunCommand?: (cmd: CadCommandId) => void;
  onEditLeader?: (entity: LeaderEntity) => void;
  activeViewportId?: string | null;
  selectedViewportId?: string | null;
  onSelectViewport?: (vpId: string | null) => void;
  onEnterMspace?: (vpId: string) => void;
  onMaximizeViewport?: (vpId: string) => void;
  dockSide?: 'left' | 'right' | 'floating';
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onOpenMultiViewport?: () => void;
  onChangeDockSide?: (dock: 'left' | 'right' | 'floating') => void;
  onStartDragPanel?: (clientX: number, clientY: number, grabOffsetX: number, grabOffsetY: number) => void;
  selectedSolidIds?: Set<string>;
  onSelectSolidIds?: (ids: Set<string>) => void;
  onSwitchModuleMode?: (mode: WorkspaceModuleMode) => void;
  onRequestView3dPreset?: (preset: Cad3DViewPreset) => void;
  isWorld3dWorkspace?: boolean;
}

const LINETYPES: LinetypeName[] = ['Continuous', 'Dashed', 'Center', 'Hidden', 'Phantom', 'DashDot'];
const LINEWEIGHTS = [0.13, 0.18, 0.25, 0.35, 0.5, 0.7, 1.0];
const CAD_COLORS = [
  '#ffffff',
  '#ef4444',
  '#facc15',
  '#4ade80',
  '#22d3ee',
  '#38bdf8',
  '#a78bfa',
  '#fb923c',
  '#e879f9',
  '#94a3b8',
];

function normalizeHexColor(raw: string): string {
  const c = (raw || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(c)) return c.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(c)) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toLowerCase();
  }
  return '#ffffff';
}

const BlockPreviewThumb: React.FC<{ block: BlockDefinition }> = ({ block }) => {
  const pts: Point2D[] = [];
  for (const e of block.entities) {
    if (e.type === 'line' || e.type === 'rect') {
      pts.push(e.p1, e.p2);
    } else if (e.type === 'circle' || e.type === 'arc') {
      pts.push(
        { x: e.center.x - e.radius, y: e.center.y - e.radius },
        { x: e.center.x + e.radius, y: e.center.y + e.radius }
      );
    } else if (e.type === 'ellipse') {
      const mr = Math.max(e.rx, e.ry);
      pts.push(
        { x: e.center.x - mr, y: e.center.y - mr },
        { x: e.center.x + mr, y: e.center.y + mr }
      );
    } else if (e.type === 'polyline' || e.type === 'mline') {
      pts.push(...e.points);
    } else if (e.type === 'polygon') {
      pts.push(
        { x: e.center.x - e.radius, y: e.center.y - e.radius },
        { x: e.center.x + e.radius, y: e.center.y + e.radius }
      );
    } else if (e.type === 'text') {
      pts.push(e.position);
    }
  }
  let minX = -10;
  let minY = -10;
  let maxX = 10;
  let maxY = 10;
  if (pts.length > 0) {
    minX = Math.min(...pts.map((p) => p.x));
    maxX = Math.max(...pts.map((p) => p.x));
    minY = Math.min(...pts.map((p) => p.y));
    maxY = Math.max(...pts.map((p) => p.y));
  }
  const spanX = Math.max(0.25, maxX - minX);
  const spanY = Math.max(0.25, maxY - minY);
  const pad = Math.max(spanX, spanY) * 0.14;
  const vbX = minX - pad;
  const vbW = spanX + pad * 2;
  const vbH = spanY + pad * 2;
  const mapY = (y: number) => maxY + pad - (y - (minY - pad));
  const sw = Math.max(vbW, vbH) * 0.045;
  const minGeom = sw * 0.25;

  return (
    <svg
      width={34}
      height={34}
      viewBox={`${vbX} ${minY - pad} ${vbW} ${vbH}`}
      className="shrink-0 rounded bg-[#0f1318] border border-[#2a3240]"
      aria-hidden="true"
    >
      {block.entities.map((e, i) => {
        const stroke = e.linetype === 'Center' ? '#f87171' : e.linetype === 'Dashed' ? '#94a3b8' : '#7dd3fc';
        const dash = e.linetype === 'Dashed' || e.linetype === 'Center' ? `${sw * 2} ${sw * 1.4}` : undefined;
        if (e.type === 'line') {
          return (
            <line
              key={e.id || i}
              x1={e.p1.x}
              y1={mapY(e.p1.y)}
              x2={e.p2.x}
              y2={mapY(e.p2.y)}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        }
        if (e.type === 'rect') {
          const x = Math.min(e.p1.x, e.p2.x);
          const yTop = Math.max(e.p1.y, e.p2.y);
          return (
            <rect
              key={e.id || i}
              x={x}
              y={mapY(yTop)}
              width={Math.max(minGeom, Math.abs(e.p2.x - e.p1.x))}
              height={Math.max(minGeom, Math.abs(e.p2.y - e.p1.y))}
              fill="none"
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        }
        if (e.type === 'circle') {
          return (
            <circle
              key={e.id || i}
              cx={e.center.x}
              cy={mapY(e.center.y)}
              r={Math.max(minGeom, e.radius)}
              fill="none"
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        }
        if (e.type === 'ellipse') {
          return (
            <ellipse
              key={e.id || i}
              cx={e.center.x}
              cy={mapY(e.center.y)}
              rx={Math.max(minGeom, e.rx)}
              ry={Math.max(minGeom, e.ry)}
              fill="none"
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        }
        if (e.type === 'arc') {
          const x1 = e.center.x + e.radius * Math.cos(e.startAngle);
          const y1 = mapY(e.center.y + e.radius * Math.sin(e.startAngle));
          const x2 = e.center.x + e.radius * Math.cos(e.endAngle);
          const y2 = mapY(e.center.y + e.radius * Math.sin(e.endAngle));
          let dAng = e.endAngle - e.startAngle;
          while (dAng < 0) dAng += Math.PI * 2;
          const largeArc = dAng > Math.PI ? 1 : 0;
          return (
            <path
              key={e.id || i}
              d={`M ${x1} ${y1} A ${e.radius} ${e.radius} 0 ${largeArc} 0 ${x2} ${y2}`}
              fill="none"
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        }
        if (e.type === 'polyline' && e.points.length > 1) {
          const pStr = e.points.map((p) => `${p.x},${mapY(p.y)}`).join(' ');
          return e.closed ? (
            <polygon key={e.id || i} points={pStr} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          ) : (
            <polyline key={e.id || i} points={pStr} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          );
        }
        if (e.type === 'polygon' && e.sides >= 3) {
          const polyPts: string[] = [];
          const outerR = e.inscribed ? e.radius : e.radius / Math.cos(Math.PI / e.sides);
          for (let k = 0; k < e.sides; k++) {
            const ang = e.rotation + (k * Math.PI * 2) / e.sides;
            polyPts.push(`${e.center.x + outerR * Math.cos(ang)},${mapY(e.center.y + outerR * Math.sin(ang))}`);
          }
          return (
            <polygon key={e.id || i} points={polyPts.join(' ')} fill="none" stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
          );
        }
        return null;
      })}
    </svg>
  );
};

export const RightPanels: React.FC<RightPanelsProps> = ({
  doc,
  activeTab,
  onChangeTab,
  selectedIds,
  onSelectIds,
  onUpdateDocument,
  onInsertBlock,
  onCreateBlockFromSelection,
  onImportBlockFromFile,
  onZoomToEntity,
  onClose,
  multiSelectMode = false,
  onToggleMultiSelect,
  onSelectSimilar,
  onJoinSelection,
  onOpenUnits,
  onOpenDimStyle,
  onOpenSystemModal,
  onRunCommand,
  onEditLeader,
  activeViewportId = null,
  selectedViewportId = null,
  onSelectViewport,
  onEnterMspace,
  onMaximizeViewport,
  dockSide = 'right',
  collapsed = false,
  onToggleCollapsed,
  onOpenMultiViewport,
  onChangeDockSide,
  onStartDragPanel,
  selectedSolidIds = new Set(),
  onSelectSolidIds,
  onSwitchModuleMode,
  onRequestView3dPreset,
  isWorld3dWorkspace = false,
}) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [newLayerName, setNewLayerName] = useState('');
  const [layerFilter, setLayerFilter] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingLayerName, setEditingLayerName] = useState('');
  const [blockScale, setBlockScale] = useState(1);
  const [blockRot, setBlockRot] = useState(0);
  const [autoUnitScale, setAutoUnitScale] = useState(true);
  const [blockUnitFilter, setBlockUnitFilter] = useState<'ALL' | 'SI' | 'FPS'>('ALL');
  const [blockCategoryFilter, setBlockCategoryFilter] = useState<'ALL' | BlockCategory>('ALL');
  const [blockSearch, setBlockSearch] = useState('');
  const [explorerFilter, setExplorerFilter] = useState('');
  const [explorerTypeFilter, setExplorerTypeFilter] = useState<string>('ALL');
  const [designVpIdx, setDesignVpIdx] = useState(0);
  const [scaleConfigVpId, setScaleConfigVpId] = useState<string | null>(null);
  const [transparencyScope, setTransparencyScope] = useState<'active' | 'all'>('active');
  const [toolspaceMode, setToolspaceMode] = useState<'prospector' | 'settings'>('prospector');
  const [selectedAlignmentIdx, setSelectedAlignmentIdx] = useState<number>(0);
  const sliderUndoRecordedRef = useRef(false);

  const civilCfg = resolveCivil3DSettings(doc);
  const cogoPointsList = doc.cogoPoints || [];
  const civilAlignmentsList = doc.civilAlignments || [];
  const terrainStats = computeCivilTerrainStats(cogoPointsList);
  const patchCivil3dSettings = (patch: Partial<typeof DEFAULT_CIVIL3D_WORLD_SETTINGS>, recordUndo = false) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          civil3dWorld: {
            ...resolveCivil3DSettings(prev),
            ...patch,
          },
        },
      }),
      recordUndo
    );
  };

  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const isPaperSpace = Boolean(activeLayout && !activeLayout.isModel);
  const editingPaperSpace = isPaperSpace && !activeViewportId;
  const activeSpaceEntities = editingPaperSpace ? activeLayout.paperEntities || [] : doc.entities;
  const selectedViewport =
    editingPaperSpace && selectedViewportId
      ? activeLayout.viewports.find((vp) => vp.id === selectedViewportId) || null
      : null;
  const viewportScaleOptions = getDocumentViewportScales(doc.viewportScaleList);

  const selectedEntities = activeSpaceEntities.filter((e) => selectedIds.has(e.id));
  const primaryEntity = selectedEntities.length === 1 ? selectedEntities[0] : null;
  const allSolids = doc.solids3d || [];
  const selectedSolids = allSolids.filter((s) => selectedSolidIds.has(s.id));
  const primarySolid = selectedSolids.length === 1 ? selectedSolids[0] : null;
  const primarySolidMetrics = primarySolid ? computeSolidGeometricMetrics(primarySolid) : null;
  const updateSelectedSolids = (updater: (s: Solid3DEntity) => Solid3DEntity, recordUndo = true) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        solids3d: (prev.solids3d || []).map((s) => (selectedSolidIds.has(s.id) ? updater(s) : s)),
      }),
      recordUndo
    );
  };
  const selectionGeo =
    selectedEntities.length > 0 ? getSelectionGeometricSummary(selectedEntities, doc.blocks) : null;
  const selectedTypeCounts = selectedEntities.reduce<Record<string, number>>((acc, ent) => {
    acc[ent.type] = (acc[ent.type] || 0) + 1;
    return acc;
  }, {});
  const distinctLayerIds = Array.from(new Set(selectedEntities.map((e) => e.layerId)));
  const distinctColors = Array.from(new Set(selectedEntities.map((e) => e.color)));
  const distinctLinetypes = Array.from(new Set(selectedEntities.map((e) => e.linetype)));
  const distinctLineweights = Array.from(new Set(selectedEntities.map((e) => e.lineweight)));
  const distinctTransp = Array.from(new Set(selectedEntities.map((e) => e.transparency)));
  const distinctLtScales = Array.from(new Set(selectedEntities.map((e) => e.linetypeScale ?? 1)));
  const commonLayerId = distinctLayerIds.length === 1 ? distinctLayerIds[0] : '__MIXED__';
  const commonColor = distinctColors.length === 1 ? distinctColors[0] : '__MIXED__';
  const commonLinetype = distinctLinetypes.length === 1 ? distinctLinetypes[0] : '__MIXED__';
  const commonLineweight = distinctLineweights.length === 1 ? distinctLineweights[0] : '__MIXED__';
  const commonTransp = distinctTransp.length === 1 ? distinctTransp[0] : null;
  const commonLtScale = distinctLtScales.length === 1 ? distinctLtScales[0] : null;
  const commonLayerObj =
    commonLayerId !== '__MIXED__' ? doc.layers.find((l) => l.id === commonLayerId) : undefined;
  const canJoinSelection =
    selectedEntities.filter((e) => e.type === 'line' || e.type === 'polyline' || e.type === 'rect' || e.type === 'polygon' || e.type === 'mline').length >= 2;

  const handleAddLayer = () => {
    const clean = newLayerName.trim() || `LAYER_${doc.layers.length + 1}`;
    if (doc.layers.some((l) => l.name.toLowerCase() === clean.toLowerCase())) return;
    const id = `L_${Date.now().toString(36)}`;
    const color = CAD_COLORS[doc.layers.length % CAD_COLORS.length];
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: [
          ...prev.layers,
          {
            id,
            name: clean,
            color,
            linetype: 'Continuous',
            lineweight: 0.25,
            transparency: 0,
            visible: true,
            frozen: false,
            locked: false,
          },
        ],
        activeLayerId: id,
      }),
      true
    );
    setNewLayerName('');
  };

  const clampLayerTransparency = (val: number) =>
    Math.max(0, Math.min(90, Math.round(Number.isFinite(val) ? val : 0)));

  const updateLayer = (id: string, patch: Partial<Layer>, recordUndo = true) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }),
      recordUndo
    );
  };

  const updateAllLayersTransparency = (transparency: number, recordUndo = true) => {
    const clean = clampLayerTransparency(transparency);
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => ({ ...l, transparency: clean })),
      }),
      recordUndo
    );
  };

  const deleteLayer = (id: string) => {
    if (id === '0' || doc.layers.length <= 1) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: prev.layers.filter((l) => l.id !== id),
        activeLayerId: prev.activeLayerId === id ? '0' : prev.activeLayerId,
        entities: prev.entities.map((e) => (e.layerId === id ? { ...e, layerId: '0' } : e)),
      }),
      true
    );
  };

  const updateSelectedEntities = (updater: (ent: CadEntity) => CadEntity) => {
    onUpdateDocument(
      (prev) => {
        const lockedLayerIds = new Set(prev.layers.filter((l) => l.locked).map((l) => l.id));
        if (editingPaperSpace && activeLayout) {
          return {
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === activeLayout.id
                ? {
                    ...l,
                    paperEntities: (l.paperEntities || []).map((e) =>
                      selectedIds.has(e.id) && !lockedLayerIds.has(e.layerId) ? updater(e) : e
                    ),
                  }
                : l
            ),
          };
        }
        return {
          ...prev,
          entities: prev.entities.map((e) =>
            selectedIds.has(e.id) && !lockedLayerIds.has(e.layerId) ? updater(e) : e
          ),
        };
      },
      true
    );
  };

  const updateViewportById = (layoutId: string, vpId: string, patch: Partial<PaperViewport>, recordUndo = true) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) =>
          l.id === layoutId
            ? {
                ...l,
                viewports: l.viewports.map((vp) => (vp.id === vpId ? { ...vp, ...patch } : vp)),
              }
            : l
        ),
      }),
      recordUndo
    );
  };

  const fitViewportToModelExtents = (layoutId: string, vp: PaperViewport) => {
    if (vp.locked) return;
    const bbox = getDocumentBBox(doc.entities, doc.blocks);
    if (!bbox) return;
    const mw = Math.max(10, bbox.maxX - bbox.minX);
    const mh = Math.max(10, bbox.maxY - bbox.minY);
    const nextScale = Math.min((vp.width * 0.88) / mw, (vp.height * 0.88) / mh);
    updateViewportById(layoutId, vp.id, {
      modelCenter: { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 },
      modelScale: Math.max(1e-6, nextScale),
    });
  };

  const tabs: Array<{ id: RightPanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'layers', label: 'Layers', icon: <Layers size={12} /> },
    { id: 'properties', label: 'Props', icon: <Sliders size={12} /> },
    { id: 'civil3d', label: 'Civil 3D', icon: <Mountain size={12} /> },
    { id: 'blocks', label: 'Blocks', icon: <Box size={12} /> },
    { id: 'groups', label: 'Groups', icon: <Users size={12} /> },
    { id: 'xrefs', label: 'XREFs', icon: <Link2 size={12} /> },
    { id: 'markups', label: 'Markups', icon: <MessageSquare size={12} /> },
    { id: 'design', label: 'Design', icon: <Compass size={12} /> },
    { id: 'explorer', label: 'Explore', icon: <FolderSearch size={12} /> },
  ];

  const paletteFullTitle =
    activeTab === 'layers'
      ? 'Layer Properties Manager'
      : activeTab === 'properties'
        ? 'Properties'
        : activeTab === 'civil3d'
          ? 'Toolspace — Civil 3D'
          : activeTab === 'blocks'
            ? 'Blocks Palette'
            : activeTab === 'groups'
              ? 'Groups Manager'
              : activeTab === 'xrefs'
                ? 'External References (XREF)'
                : activeTab === 'markups'
                  ? 'Markup & Review'
                  : activeTab === 'design'
                    ? 'Design & Units'
                    : 'Drawing Explorer';

  const startPanelTitleDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!onStartDragPanel || (e.button !== 0 && e.pointerType === 'mouse')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const rect = rootRef.current?.getBoundingClientRect();
    const ox = rect ? Math.max(12, Math.min(rect.width - 12, startX - rect.left)) : 40;
    const oy = rect ? Math.max(8, Math.min(rect.height - 8, startY - rect.top)) : 12;
    let started = false;
    const onMove = (ev: PointerEvent) => {
      if (started) return;
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) >= 5) {
        started = true;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        onStartDragPanel(ev.clientX, ev.clientY, ox, oy);
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  if (collapsed && (dockSide === 'left' || dockSide === 'right')) {
    const ExpandIcon = dockSide === 'left' ? ChevronRight : ChevronLeft;
    return (
      <div
        ref={rootRef}
        data-palette-collapsed="true"
        className={`flex flex-col items-center h-full w-full bg-[#1d2129] text-xs text-[#d6dbe4] select-none ${
          dockSide === 'left' ? 'border-r border-[#343b48]' : 'border-l border-[#343b48]'
        }`}
      >
        <div
          onPointerDown={startPanelTitleDrag}
          title="Drag palette dock · Click arrow to expand"
          className={`w-full h-6 flex items-center justify-center bg-[#171a21] border-b border-[#313846] shrink-0 ${
            onStartDragPanel ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <GripHorizontal size={11} className="text-[#38bdf8]" />
        </div>
        {onToggleCollapsed && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleCollapsed}
            title={`Expand ${paletteFullTitle} Palette`}
            aria-label="Expand Palette"
            aria-expanded={false}
            className="w-full h-7 flex items-center justify-center border-b border-[#2b3240] text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#252b37] transition-colors shrink-0"
          >
            <ExpandIcon size={13} />
          </button>
        )}
        <div className="flex-1 flex flex-col items-center gap-1 py-1.5 w-full overflow-y-auto cad-scroll">
          {tabs.map((t) => {
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChangeTab(t.id);
                  onToggleCollapsed?.();
                }}
                title={`${t.label} — Click to expand`}
                aria-label={`Expand ${t.label} palette`}
                className={`w-7 h-7 flex items-center justify-center rounded-xs border transition-colors shrink-0 ${
                  isActive
                    ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-[#38bdf8]'
                    : 'border-transparent text-[#94a3b8] hover:text-white hover:bg-[#2a313f]'
                }`}
              >
                {t.icon}
              </button>
            );
          })}
        </div>
        {onClose && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            title="Close Palette"
            aria-label="Close Palette"
            className="w-full h-6 flex items-center justify-center border-t border-[#2b3240] text-[#64748b] hover:text-[#fca5a5] hover:bg-[#3a2026] shrink-0"
          >
            <X size={11} />
          </button>
        )}
      </div>
    );
  }

  const CollapsePaletteIcon =
    dockSide === 'floating'
      ? collapsed
        ? ChevronDown
        : ChevronUp
      : dockSide === 'left'
        ? ChevronLeft
        : ChevronRight;

  return (
    <div
      ref={rootRef}
      data-palette-collapsed={collapsed ? 'true' : 'false'}
      className={`flex flex-col ${collapsed && dockSide === 'floating' ? 'h-auto' : 'h-full'} bg-[#22262f] text-xs text-[#d6dbe4] select-none ${
        dockSide === 'left'
          ? 'border-r border-[#343b48]'
          : dockSide === 'floating'
            ? 'border border-[#4b5568] rounded shadow-2xl'
            : 'border-l border-[#343b48]'
      }`}
    >
      {/* AutoCAD-style Draggable Palette Title Bar */}
      <div
        onPointerDown={startPanelTitleDrag}
        onDoubleClick={() => onToggleCollapsed?.()}
        title="Drag to dock Left, Right, or Float · Double-click to collapse/expand"
        className={`flex items-center justify-between gap-1.5 px-2 h-6 bg-[#171a21] border-b border-[#313846] shrink-0 ${
          onStartDragPanel ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal size={12} className="text-[#38bdf8] shrink-0" />
          <span className="text-[10.5px] font-semibold text-[#e2e8f0] truncate">
            {paletteFullTitle}
          </span>
        </div>
        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {onToggleCollapsed && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onToggleCollapsed}
              title={collapsed ? 'Expand Palette' : 'Collapse Palette'}
              aria-label={collapsed ? 'Expand Palette' : 'Collapse Palette'}
              aria-expanded={!collapsed}
              className="p-0.5 rounded text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#2a313e]"
            >
              <CollapsePaletteIcon size={11} />
            </button>
          )}
          {onChangeDockSide && (
            <>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChangeDockSide('left')}
                title="Dock Palette Left"
                aria-label="Dock Palette Left"
                className={`p-0.5 rounded transition-colors ${
                  dockSide === 'left'
                    ? 'text-[#38bdf8] bg-[#2a3342]'
                    : 'text-[#94a3b8] hover:text-white hover:bg-[#2a313e]'
                }`}
              >
                <PanelLeft size={11} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChangeDockSide('floating')}
                title="Float Palette"
                aria-label="Float Palette"
                className={`p-0.5 rounded transition-colors ${
                  dockSide === 'floating'
                    ? 'text-[#38bdf8] bg-[#2a3342]'
                    : 'text-[#94a3b8] hover:text-white hover:bg-[#2a313e]'
                }`}
              >
                <ExternalLink size={11} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChangeDockSide('right')}
                title="Dock Palette Right"
                aria-label="Dock Palette Right"
                className={`p-0.5 rounded transition-colors ${
                  dockSide === 'right'
                    ? 'text-[#38bdf8] bg-[#2a3342]'
                    : 'text-[#94a3b8] hover:text-white hover:bg-[#2a313e]'
                }`}
              >
                <PanelRight size={11} />
              </button>
            </>
          )}
          {onClose && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              title="Close Palette"
              aria-label="Close Palette"
              className="p-0.5 rounded text-[#94a3b8] hover:text-[#fca5a5] hover:bg-[#3a2026] ml-0.5"
            >
              <X size={11} />
            </button>
          )}
        </div>
      </div>

      {!(collapsed && dockSide === 'floating') && (
        <>

      {/* Docking Panel Tab Strip */}
      <div className="grid grid-cols-4 border-b border-[#343b48] bg-[#1b1e25] shrink-0">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => onChangeTab(t.id)}
            title={t.label}
            className={`flex items-center justify-center gap-1 py-1.5 px-1 text-[10px] font-medium transition-colors border-b-2 ${
              activeTab === t.id
                ? 'bg-[#252a35] text-[#38bdf8] border-[#38bdf8]'
                : 'text-[#94a3b8] border-transparent hover:text-[#e2e8f0] hover:bg-[#22262f]'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto cad-scroll p-2.5 space-y-2.5">
        {activeTab === 'layers' && (() => {
          const currentActiveLayer =
            doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
          const allMixedTransparency = doc.layers.some(
            (l) => l.transparency !== (doc.layers[0]?.transparency ?? 0)
          );
          const anyLayerTransparent = doc.layers.some((l) => l.transparency > 0);
          const targetTransparency =
            transparencyScope === 'active'
              ? currentActiveLayer?.transparency ?? 0
              : allMixedTransparency
                ? currentActiveLayer?.transparency ?? 0
                : doc.layers[0]?.transparency ?? 0;

          const applyScopedTransparency = (nextVal: number, recordUndo = true) => {
            const clean = clampLayerTransparency(nextVal);
            if (transparencyScope === 'all') {
              updateAllLayersTransparency(clean, recordUndo);
            } else if (currentActiveLayer) {
              updateLayer(currentActiveLayer.id, { transparency: clean }, recordUndo);
            }
          };

          const currentOpacityPct = 100 - targetTransparency;
          const activeHex = normalizeHexColor(currentActiveLayer?.color || '#ffffff');

          return (
          <div className="space-y-2">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newLayerName}
                onChange={(e) => setNewLayerName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddLayer()}
                placeholder="New layer name..."
                className="flex-1 min-w-0 bg-[#15181e] border border-[#363d4a] rounded px-2 py-1 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
              />
              <button
                onClick={handleAddLayer}
                title="Create New Layer"
                className="px-2 py-1 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3e4756] rounded text-xs font-medium flex items-center gap-1 transition-colors"
              >
                <Plus size={13} />
                Add
              </button>
            </div>

            {/* Active Layer Color & Opacity Controls */}
            <div className="rounded border border-[#323a48] bg-[#1a1f27] p-2 space-y-2">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-[#e2e8f0]">
                  Active Layer Appearance
                </span>
                <div className="flex items-center rounded border border-[#323a48] bg-[#13161c] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setTransparencyScope('active')}
                    title="Adjust the current active layer"
                    className={`px-1.5 py-0.5 rounded-xs transition-colors ${
                      transparencyScope === 'active'
                        ? 'bg-[#38bdf8] text-[#0f172a] font-semibold'
                        : 'text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    Active ({currentActiveLayer?.name || '0'})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransparencyScope('all')}
                    title="Adjust opacity across all layers globally"
                    className={`px-1.5 py-0.5 rounded-xs transition-colors ${
                      transparencyScope === 'all'
                        ? 'bg-[#38bdf8] text-[#0f172a] font-semibold'
                        : 'text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    All Layers
                  </button>
                </div>
              </div>

              {/* Active Layer Color Picker */}
              {currentActiveLayer && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[10px] text-[#94a3b8] shrink-0">Layer Color</span>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="hidden sm:flex items-center gap-0.5">
                      {CAD_COLORS.slice(0, 6).map((presetColor) => (
                        <button
                          key={presetColor}
                          type="button"
                          onClick={() => updateLayer(currentActiveLayer.id, { color: presetColor })}
                          title={`Set layer ${currentActiveLayer.name} color to ${presetColor}`}
                          className={`w-3 h-3 rounded-xs border transition-transform ${
                            activeHex === presetColor.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-[#475569] hover:scale-110'
                          }`}
                          style={{ backgroundColor: presetColor }}
                        />
                      ))}
                    </div>
                    <label
                      title={`Click to pick color for layer ${currentActiveLayer.name}`}
                      className="relative flex items-center gap-1.5 px-1.5 py-0.5 rounded border border-[#3e4756] bg-[#12151b] hover:border-[#38bdf8] cursor-pointer transition-colors"
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-xs border border-[#475569] shrink-0"
                        style={{ backgroundColor: activeHex }}
                      />
                      <span className="text-[10px] font-mono text-[#e2e8f0] uppercase">
                        {activeHex}
                      </span>
                      <input
                        type="color"
                        aria-label="Active Layer Color Picker"
                        value={activeHex}
                        onChange={(e) => updateLayer(currentActiveLayer.id, { color: e.target.value })}
                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Active / Global Layer Opacity Slider */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#94a3b8]">Layer Opacity</span>
                  <span className="text-[#cbd5e1] tabular-nums">
                    {currentOpacityPct}% <span className="text-[#64748b]">(Transp. {targetTransparency}%)</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    title={`Opacity preview: ${currentOpacityPct}%`}
                    className="w-5 h-5 rounded-xs border border-[#475569] shrink-0 relative overflow-hidden"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #334155 25%, transparent 25%), linear-gradient(-45deg, #334155 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #334155 75%), linear-gradient(-45deg, transparent 75%, #334155 75%)',
                      backgroundSize: '6px 6px',
                      backgroundPosition: '0 0, 0 3px, 3px -3px, -3px 0',
                    }}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        backgroundColor: activeHex,
                        opacity: Math.max(0.1, currentOpacityPct / 100),
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    aria-label="Active Layer Opacity Slider"
                    min={10}
                    max={100}
                    step={1}
                    value={currentOpacityPct}
                    onPointerDown={() => {
                      sliderUndoRecordedRef.current = false;
                    }}
                    onChange={(e) => {
                      const shouldRecordUndo = !sliderUndoRecordedRef.current;
                      sliderUndoRecordedRef.current = true;
                      applyScopedTransparency(100 - Number(e.target.value), shouldRecordUndo);
                    }}
                    className="flex-1 min-w-0 accent-[#38bdf8] cursor-pointer h-1.5"
                  />
                  <div className="flex items-center gap-0.5 bg-[#12151b] border border-[#343c4a] rounded px-1.5 py-0.5 w-14 shrink-0">
                    <input
                      type="number"
                      aria-label="Active Layer Opacity Percentage"
                      min={10}
                      max={100}
                      step={5}
                      value={currentOpacityPct}
                      onChange={(e) => applyScopedTransparency(100 - Number(e.target.value), true)}
                      className="w-full bg-transparent text-[#f8fafc] text-right text-[11px] tabular-nums focus:outline-none"
                    />
                    <span className="text-[#64748b] text-[10px]">%</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {[100, 75, 50, 25, 10].map((opacityPreset) => {
                    const transpVal = 100 - opacityPreset;
                    return (
                      <button
                        key={opacityPreset}
                        type="button"
                        onClick={() => applyScopedTransparency(transpVal, true)}
                        className={`px-1.5 py-0.5 rounded-xs text-[10px] border tabular-nums transition-colors ${
                          targetTransparency === transpVal &&
                          (transparencyScope === 'active' || !allMixedTransparency)
                            ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#7dd3fc]'
                            : 'bg-[#141820] border-[#2e3542] text-[#94a3b8] hover:text-white hover:border-[#475569]'
                        }`}
                      >
                        {opacityPreset}%
                      </button>
                    );
                  })}
                </div>
                {anyLayerTransparent && (
                  <button
                    type="button"
                    onClick={() => updateAllLayersTransparency(0, true)}
                    title="Reset all layers to 100% opacity (0% transparency)"
                    className="px-1.5 py-0.5 rounded-xs text-[10px] border border-[#3e4756] bg-[#242a35] hover:bg-[#333c4b] text-[#cbd5e1] shrink-0"
                  >
                    Reset All
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#94a3b8] px-0.5">
              <span>{doc.layers.length} layers</span>
              <div className="flex items-center gap-1">
                {onOpenSystemModal && (
                  <button
                    type="button"
                    onClick={() => onOpenSystemModal('layerstate')}
                    title="Layer States Manager (LAYERSTATE)"
                    className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[#7dd3fc] font-medium"
                  >
                    States...
                  </button>
                )}
                {selectedEntities.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const keepSet = new Set(selectedEntities.map((e) => e.layerId));
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          layers: prev.layers.map((l) => ({ ...l, visible: keepSet.has(l.id) })),
                        }),
                        true
                      );
                    }}
                    title="Isolate layers of selected objects"
                    className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[#cbd5e1]"
                  >
                    Isolate
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        layers: prev.layers.map((l) => ({ ...l, visible: true, frozen: false })),
                      }),
                      true
                    )
                  }
                  title="Show & Thaw all layers"
                  className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[#cbd5e1]"
                >
                  All On
                </button>
                {doc.layers.some((l) => l.locked) && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          layers: prev.layers.map((l) => (l.locked ? { ...l, locked: false } : l)),
                        }),
                        true
                      )
                    }
                    title="Unlock all locked layers"
                    className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#f59e0b]/15 hover:bg-[#f59e0b]/25 border border-[#f59e0b]/50 text-[#fbbf24] font-medium transition-colors"
                  >
                    <Unlock size={10} />
                    Unlock All ({doc.layers.filter((l) => l.locked).length})
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              <Search size={11} className="absolute left-2 top-1.5 text-[#64748b]" />
              <input
                type="text"
                value={layerFilter}
                onChange={(e) => setLayerFilter(e.target.value)}
                placeholder="Search layers..."
                className="w-full bg-[#15181e] border border-[#313846] rounded pl-6 pr-2 py-0.5 text-[11px] text-white placeholder-[#64748b]"
              />
            </div>

            <div className="space-y-1">
              {(() => {
                const vpFreezeTarget = isPaperSpace
                  ? (activeViewportId ? activeLayout.viewports.find((v) => v.id === activeViewportId) : null) ||
                    selectedViewport ||
                    activeLayout.viewports[0] ||
                    null
                  : null;
                return (
                  <>
                    {vpFreezeTarget && (
                      <div className="flex items-center justify-between px-2 py-1 rounded bg-[#151b26] border border-[#2b394e] text-[10px] text-[#7dd3fc]">
                        <span>VP Freeze Target:</span>
                        <span className="font-semibold truncate max-w-[140px]">
                          {vpFreezeTarget.name || 'Viewport'}
                        </span>
                      </div>
                    )}
                    {doc.layers
                      .filter((l) => !layerFilter.trim() || l.name.toLowerCase().includes(layerFilter.trim().toLowerCase()))
                      .map((layer) => {
                        const isCurrent = doc.activeLayerId === layer.id;
                        const count = doc.entities.filter((e) => e.layerId === layer.id).length;
                        const layerHex = normalizeHexColor(layer.color);
                        const isVpFrozen = vpFreezeTarget
                          ? (vpFreezeTarget.hiddenLayerIds || []).includes(layer.id)
                          : false;
                return (
                  <div
                    key={layer.id}
                    className={`rounded border p-1.5 transition-colors ${
                      isCurrent
                        ? 'bg-[#2a313d] border-[#38bdf8]/70'
                        : layer.locked
                          ? 'bg-[#1c2028] border-[#f59e0b]/45 hover:border-[#f59e0b]/70'
                          : 'bg-[#1c2028] border-[#2e3440] hover:border-[#434c5e]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDocument((prev) => ({ ...prev, activeLayerId: layer.id }), false)
                          }
                          title="Set Current Layer"
                          className="shrink-0"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-sm flex items-center justify-center border ${
                              isCurrent
                                ? 'bg-[#38bdf8] border-[#38bdf8] text-[#0f172a]'
                                : 'border-[#475569] text-transparent'
                            }`}
                          >
                            <Check size={10} strokeWidth={3} />
                          </span>
                        </button>
                        <label
                          title={`Change ${layer.name} layer color (${layerHex})`}
                          className="relative w-4 h-4 rounded-sm border border-[#475569] hover:border-[#38bdf8] cursor-pointer shrink-0 overflow-hidden transition-colors"
                          style={{ backgroundColor: layerHex }}
                        >
                          <input
                            type="color"
                            aria-label={`${layer.name} Layer Color Picker`}
                            value={layerHex}
                            onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDocument((prev) => ({ ...prev, activeLayerId: layer.id }), false)
                          }
                          title="Set Current Layer"
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                        >
                          {editingLayerId === layer.id ? (
                            <input
                              autoFocus
                              value={editingLayerName}
                              onChange={(e) => setEditingLayerName(e.target.value)}
                              onBlur={() => {
                                if (editingLayerName.trim()) {
                                  updateLayer(layer.id, { name: editingLayerName.trim() });
                                }
                                setEditingLayerId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  if (editingLayerName.trim()) {
                                    updateLayer(layer.id, { name: editingLayerName.trim() });
                                  }
                                  setEditingLayerId(null);
                                }
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="bg-[#111318] border border-[#38bdf8] px-1 py-0.5 text-xs text-white rounded w-24"
                            />
                          ) : (
                            <span
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                if (layer.id !== '0') {
                                  setEditingLayerId(layer.id);
                                  setEditingLayerName(layer.name);
                                }
                              }}
                              className="truncate font-medium text-[#e2e8f0]"
                            >
                              {layer.name}
                            </span>
                          )}
                          <span className="text-[10px] text-[#64748b] tabular-nums shrink-0">({count})</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
                          title={layer.visible ? 'Turn Layer Off' : 'Turn Layer On'}
                          className={`p-1 rounded hover:bg-[#333b49] ${
                            layer.visible ? 'text-[#facc15]' : 'text-[#475569]'
                          }`}
                        >
                          {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                        </button>
                        <button
                          onClick={() => updateLayer(layer.id, { frozen: !layer.frozen })}
                          title={layer.frozen ? 'Thaw Layer' : 'Freeze Layer'}
                          className={`p-1 rounded hover:bg-[#333b49] ${
                            layer.frozen ? 'text-[#38bdf8]' : 'text-[#64748b]'
                          }`}
                        >
                          <Snowflake size={12} />
                        </button>
                        {vpFreezeTarget && (
                          <button
                            type="button"
                            onClick={() => {
                              const prevHidden = vpFreezeTarget.hiddenLayerIds || [];
                              const nextHidden = isVpFrozen
                                ? prevHidden.filter((id) => id !== layer.id)
                                : [...prevHidden, layer.id];
                              updateViewportById(activeLayout.id, vpFreezeTarget.id, {
                                hiddenLayerIds: nextHidden,
                              });
                            }}
                            title={
                              isVpFrozen
                                ? `VP Thaw "${layer.name}" in ${vpFreezeTarget.name || 'Viewport'}`
                                : `VP Freeze "${layer.name}" in ${vpFreezeTarget.name || 'Viewport'} only`
                            }
                            className={`px-1 py-0.5 rounded border text-[9.5px] font-semibold flex items-center gap-0.5 transition-colors ${
                              isVpFrozen
                                ? 'bg-[#38bdf8]/20 border-[#38bdf8]/70 text-[#7dd3fc]'
                                : 'bg-[#171b22] border-[#2f3644] text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#333b49]'
                            }`}
                          >
                            <Snowflake size={10} />
                            <span>VP</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
                          aria-label={layer.locked ? `Unlock layer ${layer.name}` : `Lock layer ${layer.name}`}
                          aria-pressed={layer.locked}
                          title={
                            layer.locked
                              ? 'Layer Locked (modifications prevented while drafting) — click to Unlock'
                              : 'Layer Unlocked — click to Lock against modifications while drafting'
                          }
                          className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10px] font-medium transition-colors ${
                            layer.locked
                              ? 'bg-[#f59e0b]/20 border-[#f59e0b]/60 text-[#fbbf24] hover:bg-[#f59e0b]/30'
                              : 'bg-[#171b22] border-[#2f3644] text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#333b49]'
                          }`}
                        >
                          {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                          <span className="hidden sm:inline">{layer.locked ? 'Locked' : 'Lock'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateLayer(layer.id, { plot: layer.plot === false ? true : false })}
                          title={layer.plot === false ? 'Do Not Plot (click to enable plotting/PDF)' : 'Plot Enabled (click to make non-plotting Defpoints)'}
                          className={`p-1 rounded hover:bg-[#333b49] ${
                            layer.plot === false ? 'text-[#f87171] line-through' : 'text-[#4ade80]'
                          }`}
                        >
                          <Printer size={11} />
                        </button>
                        {layer.id !== '0' && (
                          <button
                            onClick={() => deleteLayer(layer.id)}
                            title="Delete Layer"
                            className="p-1 rounded hover:bg-[#3f2629] text-[#94a3b8] hover:text-[#f87171]"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Layer Linetype & Lineweight row */}
                    <div className="grid grid-cols-2 gap-1 mt-1.5 pt-1.5 border-t border-[#2c3340] text-[10px]">
                      <select
                        value={layer.linetype}
                        onChange={(e) =>
                          updateLayer(layer.id, { linetype: e.target.value as LinetypeName })
                        }
                        title="Layer Linetype"
                        className="bg-[#15181e] border border-[#313846] rounded px-1 py-0.5 text-[#cbd5e1]"
                      >
                        {LINETYPES.map((lt) => (
                          <option key={lt} value={lt}>
                            {lt}
                          </option>
                        ))}
                      </select>
                      <select
                        value={layer.lineweight}
                        onChange={(e) =>
                          updateLayer(layer.id, { lineweight: parseFloat(e.target.value) })
                        }
                        title="Layer Lineweight (mm)"
                        className="bg-[#15181e] border border-[#313846] rounded px-1 py-0.5 text-[#cbd5e1] tabular-nums"
                      >
                        {LINEWEIGHTS.map((lw) => (
                          <option key={lw} value={lw}>
                            {lw.toFixed(2)} mm
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Per-Layer Transparency Slider & Input Row */}
                    <div className="flex items-center gap-1.5 mt-1.5 text-[10px]">
                      <span className="text-[#94a3b8] shrink-0">Transp.</span>
                      <input
                        type="range"
                        aria-label={`${layer.name} Layer Transparency`}
                        min={0}
                        max={90}
                        step={5}
                        value={layer.transparency}
                        onPointerDown={() => {
                          sliderUndoRecordedRef.current = false;
                        }}
                        onChange={(e) => {
                          const shouldRecordUndo = !sliderUndoRecordedRef.current;
                          sliderUndoRecordedRef.current = true;
                          updateLayer(
                            layer.id,
                            { transparency: clampLayerTransparency(Number(e.target.value)) },
                            shouldRecordUndo
                          );
                        }}
                        title={`Adjust ${layer.name} layer transparency globally`}
                        className="flex-1 min-w-0 accent-[#38bdf8] cursor-pointer h-1"
                      />
                      <div className="flex items-center gap-0.5 bg-[#15181e] border border-[#313846] rounded px-1 w-12 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={90}
                          step={5}
                          value={layer.transparency}
                          onChange={(e) =>
                            updateLayer(layer.id, {
                              transparency: clampLayerTransparency(Number(e.target.value)),
                            })
                          }
                          title="Layer Transparency (%)"
                          className="w-full bg-transparent text-[#cbd5e1] text-right tabular-nums focus:outline-none"
                        />
                        <span className="text-[#64748b]">%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
                  </>
                );
              })()}
            </div>
          </div>
          );
        })()}

        {activeTab === 'properties' && (
          <div className="space-y-2.5">
            {selectedSolids.length > 0 && (
              <div className="space-y-2 bg-[#161b24] border border-[#38bdf8]/45 rounded p-2">
                <div className="flex items-center justify-between gap-1 border-b border-[#2b3444] pb-1.5">
                  <span className="font-semibold text-[#38bdf8] truncate text-[11px]">
                    {primarySolid ? `3D SOLID: ${primarySolid.name}` : `${selectedSolids.length} 3D Solids Selected`}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSwitchModuleMode?.('3d')}
                      className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[10px] text-[#7dd3fc]"
                    >
                      3D View
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSolidIds?.(new Set())}
                      className="text-[10px] text-[#94a3b8] hover:text-white px-1"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Material Finish & Layer */}
                <PropRow label="Material">
                  <select
                    value={primarySolid ? primarySolid.materialPreset : selectedSolids[0].materialPreset}
                    onChange={(e) =>
                      updateSelectedSolids((s) => ({
                        ...s,
                        materialPreset: e.target.value as Cad3DMaterialPreset,
                      }))
                    }
                    className="w-full bg-[#12161d] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                  >
                    {Object.values(CAD_3D_MATERIAL_PRESETS).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </PropRow>
                <PropRow label="Layer">
                  <select
                    value={primarySolid ? primarySolid.layerId : selectedSolids[0].layerId}
                    onChange={(e) => updateSelectedSolids((s) => ({ ...s, layerId: e.target.value }))}
                    className="w-full bg-[#12161d] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                  >
                    {doc.layers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </PropRow>
                {primarySolid && (
                  <>
                    <PropRow label="Opacity %">
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={100 - (primarySolid.transparency ?? 0)}
                        onChange={(e) =>
                          updateSelectedSolids((s) => ({
                            ...s,
                            transparency: 100 - Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#38bdf8]"
                      />
                    </PropRow>

                    {/* Transform Coordinates */}
                    <div className="pt-1 border-t border-[#29303d] space-y-1">
                      <div className="text-[10px] font-semibold text-[#94a3b8]">3D TRANSFORM (WCS)</div>
                      <div className="grid grid-cols-3 gap-1">
                        <label className="text-[10px] text-[#94a3b8]">
                          Pos X
                          <NumInput
                            value={primarySolid.position.x}
                            onCommit={(v) =>
                              updateSelectedSolids((s) => ({ ...s, position: { ...s.position, x: v } }))
                            }
                          />
                        </label>
                        <label className="text-[10px] text-[#94a3b8]">
                          Pos Y
                          <NumInput
                            value={primarySolid.position.y}
                            onCommit={(v) =>
                              updateSelectedSolids((s) => ({ ...s, position: { ...s.position, y: v } }))
                            }
                          />
                        </label>
                        <label className="text-[10px] text-[#94a3b8]">
                          Elev Z
                          <NumInput
                            value={primarySolid.position.z}
                            onCommit={(v) =>
                              updateSelectedSolids((s) => ({ ...s, position: { ...s.position, z: v } }))
                            }
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <label className="text-[10px] text-[#94a3b8]">
                          Rot X°
                          <NumInput
                            value={primarySolid.rotation.x}
                            onCommit={(v) =>
                              updateSelectedSolids((s) => ({ ...s, rotation: { ...s.rotation, x: v } }))
                            }
                          />
                        </label>
                        <label className="text-[10px] text-[#94a3b8]">
                          Rot Y°
                          <NumInput
                            value={primarySolid.rotation.y}
                            onCommit={(v) =>
                              updateSelectedSolids((s) => ({ ...s, rotation: { ...s.rotation, y: v } }))
                            }
                          />
                        </label>
                        <label className="text-[10px] text-[#94a3b8]">
                          Rot Z°
                          <NumInput
                            value={primarySolid.rotation.z}
                            onCommit={(v) =>
                              updateSelectedSolids((s) => ({ ...s, rotation: { ...s.rotation, z: v } }))
                            }
                          />
                        </label>
                      </div>
                    </div>

                    {/* Parametric Solid Geometry */}
                    <div className="pt-1 border-t border-[#29303d] space-y-1">
                      <div className="text-[10px] font-semibold text-[#94a3b8]">SOLID PARAMETERS</div>
                      <div className="grid grid-cols-2 gap-1">
                        {primarySolid.params.width !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Width (X)
                            <NumInput
                              value={primarySolid.params.width}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, width: Math.max(0.2, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.depth !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Depth (Y)
                            <NumInput
                              value={primarySolid.params.depth}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, depth: Math.max(0.2, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.height !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Height (Z)
                            <NumInput
                              value={primarySolid.params.height}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, height: Math.max(0.2, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.radius !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Radius
                            <NumInput
                              value={primarySolid.params.radius}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, radius: Math.max(0.2, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.radiusBottom !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Base Radius
                            <NumInput
                              value={primarySolid.params.radiusBottom}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, radiusBottom: Math.max(0.2, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.radiusTop !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Top Radius
                            <NumInput
                              value={primarySolid.params.radiusTop}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, radiusTop: Math.max(0, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.majorRadius !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Major Radius
                            <NumInput
                              value={primarySolid.params.majorRadius}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, majorRadius: Math.max(1, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.tubeRadius !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Tube Radius
                            <NumInput
                              value={primarySolid.params.tubeRadius}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, tubeRadius: Math.max(0.2, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.bevelSize !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Bevel Edge
                            <NumInput
                              value={primarySolid.params.bevelSize}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, bevelSize: Math.max(0, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                        {primarySolid.params.turns !== undefined && (
                          <label className="text-[10px] text-[#94a3b8]">
                            Coil Turns
                            <NumInput
                              value={primarySolid.params.turns}
                              onCommit={(v) =>
                                updateSelectedSolids((s) => ({
                                  ...s,
                                  params: { ...s.params, turns: Math.max(0.5, v) },
                                }))
                              }
                            />
                          </label>
                        )}
                      </div>
                      <label className="flex items-center gap-1.5 pt-1 text-[10.5px] text-[#cbd5e1] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(primarySolid.params.hollowShell)}
                          onChange={(e) =>
                            updateSelectedSolids((s) => ({
                              ...s,
                              params: {
                                ...s.params,
                                hollowShell: e.target.checked,
                                wallThickness: s.params.wallThickness ?? 1.5,
                              },
                            }))
                          }
                          className="accent-[#38bdf8]"
                        />
                        <span>Hollow Shell Wall</span>
                      </label>
                    </div>

                    {/* Volume & Mass Metrics */}
                    {primarySolidMetrics && (
                      <div className="pt-1 border-t border-[#29303d] text-[10px] text-[#94a3b8] space-y-0.5">
                        <div className="flex justify-between">
                          <span>BBox (W×D×H):</span>
                          <span className="text-white font-mono-cad">
                            {primarySolidMetrics.widthX.toFixed(1)} × {primarySolidMetrics.depthY.toFixed(1)} ×{' '}
                            {primarySolidMetrics.heightZ.toFixed(1)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Volume:</span>
                          <span className="text-[#38bdf8] font-mono-cad">
                            {primarySolidMetrics.volume.toFixed(2)} cu.u
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Surface Area:</span>
                          <span className="text-white font-mono-cad">
                            {primarySolidMetrics.surfaceArea.toFixed(2)} sq.u
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Mesh Facets:</span>
                          <span className="text-slate-300 font-mono-cad">
                            {primarySolidMetrics.triangleCount} tris
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Quick 3D Operations */}
                <div className="flex flex-wrap gap-1 pt-1 border-t border-[#29303d]">
                  {selectedSolids.length >= 2 && onRunCommand && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRunCommand('UNION')}
                        className="px-2 py-0.5 rounded bg-sky-700 hover:bg-sky-600 text-white text-[10px]"
                      >
                        Union
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunCommand('SUBTRACT')}
                        className="px-2 py-0.5 rounded bg-amber-700 hover:bg-amber-600 text-white text-[10px]"
                      >
                        Subtract
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunCommand('INTERSECT')}
                        className="px-2 py-0.5 rounded bg-indigo-700 hover:bg-indigo-600 text-white text-[10px]"
                      >
                        Intersect
                      </button>
                    </>
                  )}
                  {onRunCommand && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRunCommand('3DARRAY')}
                        className="px-2 py-0.5 rounded bg-[#232b38] hover:bg-[#323d4f] text-slate-200 text-[10px]"
                      >
                        3D Array
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunCommand('3DMIRROR')}
                        className="px-2 py-0.5 rounded bg-[#232b38] hover:bg-[#323d4f] text-slate-200 text-[10px]"
                      >
                        3D Mirror
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          solids3d: (prev.solids3d || []).filter((s) => !selectedSolidIds.has(s.id)),
                        }),
                        true
                      );
                      onSelectSolidIds?.(new Set());
                    }}
                    className="ml-auto px-2 py-0.5 rounded bg-rose-900/60 hover:bg-rose-700 text-rose-200 text-[10px]"
                  >
                    Delete 3D
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-1 border-b border-[#343b48] pb-1.5">
              <span className="font-semibold text-[#e2e8f0] truncate">
                {selectedEntities.length === 0
                  ? (selectedViewport || (isPaperSpace && activeViewportId ? activeLayout.viewports.find((vp) => vp.id === activeViewportId) : null))
                    ? `Viewport: ${(selectedViewport || activeLayout.viewports.find((vp) => vp.id === activeViewportId))?.name || (selectedViewport || activeLayout.viewports.find((vp) => vp.id === activeViewportId))?.id}`
                    : 'No 2D Selection (Defaults)'
                  : selectedEntities.length === 1
                    ? `Object: ${primaryEntity!.type.toUpperCase()}`
                    : `${selectedEntities.length} Objects Selected`}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {onToggleMultiSelect && (
                  <button
                    type="button"
                    onClick={onToggleMultiSelect}
                    title="Toggle Click-to-Add Multi-Select Mode"
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                      multiSelectMode
                        ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc]'
                        : 'bg-[#1a1e26] text-[#94a3b8] border-[#343b48] hover:text-white'
                    }`}
                  >
                    +Multi
                  </button>
                )}
                {selectedEntities.length > 0 && onSelectSimilar && (
                  <button
                    type="button"
                    onClick={onSelectSimilar}
                    title="Select all objects of same type & layer (SELECTSIMILAR)"
                    className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[#252b36] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#cbd5e1] border border-[#3a4354] flex items-center gap-0.5 transition-colors"
                  >
                    <Sparkles size={10} />
                    Similar
                  </button>
                )}
                {selectedEntities.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectIds(new Set())}
                    className="text-[11px] text-[#38bdf8] hover:underline px-1"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Object Type Filter Chips when multiple entities are selected */}
            {selectedEntities.length > 1 && (
              <div className="flex flex-wrap gap-1">
                <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#38bdf8] text-[10px] font-semibold">
                  All ({selectedEntities.length})
                </span>
                {Object.entries(selectedTypeCounts).map(([typeKey, cnt]) => (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() =>
                      onSelectIds(
                        new Set(
                          selectedEntities.filter((e) => e.type === typeKey).map((e) => e.id)
                        )
                      )
                    }
                    title={`Keep only ${typeKey.toUpperCase()} objects selected`}
                    className="px-1.5 py-0.5 rounded bg-[#1b1f27] hover:bg-[#2c3442] border border-[#343b48] hover:border-[#38bdf8] text-[#cbd5e1] text-[10px] uppercase transition-colors"
                  >
                    {typeKey} ({cnt})
                  </button>
                ))}
              </div>
            )}

            {selectedEntities.length > 0 &&
              selectedEntities.some((e) => doc.layers.find((l) => l.id === e.layerId)?.locked) && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#f59e0b]/15 border border-[#f59e0b]/45 text-[10px] text-[#fbbf24]">
                  <Lock size={11} className="shrink-0" />
                  <span>Selection includes a locked layer — unlock in Layers panel to modify.</span>
                </div>
              )}

            {selectedEntities.length > 0 ? (
              <div className="space-y-2">
                {/* General Properties */}
                <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                  <div className="text-[10px] font-semibold text-[#94a3b8]">GENERAL</div>
                  <PropRow label="Object Type">
                    <span className="text-[#38bdf8] font-semibold uppercase text-[11px]">
                      {primaryEntity
                        ? primaryEntity.type
                        : `Mixed (${Object.keys(selectedTypeCounts).length} types)`}
                    </span>
                  </PropRow>
                  {primaryEntity && (
                    <PropRow label="Object ID">
                      <span className="text-[#94a3b8] font-mono-cad text-[10px] truncate block">
                        {primaryEntity.id}
                      </span>
                    </PropRow>
                  )}
                  <PropRow label="Layer">
                    <div className="flex items-center gap-1.5">
                      {commonLayerObj && (
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: commonLayerObj.color }}
                        />
                      )}
                      <select
                        value={commonLayerId}
                        onChange={(e) => {
                          if (e.target.value === '__MIXED__') return;
                          updateSelectedEntities((ent) => ({ ...ent, layerId: e.target.value }));
                        }}
                        className="w-full min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        {commonLayerId === '__MIXED__' && (
                          <option value="__MIXED__">— Mixed Layers —</option>
                        )}
                        {doc.layers.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </PropRow>
                  <PropRow label="Color">
                    <div className="flex items-center gap-1">
                      <select
                        value={
                          commonColor === '__MIXED__'
                            ? '__MIXED__'
                            : commonColor === 'BYLAYER'
                              ? 'BYLAYER'
                              : 'CUSTOM'
                        }
                        onChange={(e) => {
                          if (e.target.value === '__MIXED__') return;
                          updateSelectedEntities((ent) => ({
                            ...ent,
                            color:
                              e.target.value === 'BYLAYER'
                                ? 'BYLAYER'
                                : commonLayerObj?.color || '#ffffff',
                          }));
                        }}
                        className="flex-1 min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white"
                      >
                        {commonColor === '__MIXED__' && (
                          <option value="__MIXED__">— Mixed —</option>
                        )}
                        <option value="BYLAYER">
                          ByLayer{commonLayerObj ? ` (${commonLayerObj.color})` : ''}
                        </option>
                        <option value="CUSTOM">Custom</option>
                      </select>
                      {commonColor !== '__MIXED__' && commonColor !== 'BYLAYER' && (
                        <input
                          type="color"
                          value={commonColor}
                          onChange={(e) =>
                            updateSelectedEntities((ent) => ({ ...ent, color: e.target.value }))
                          }
                          className="w-6 h-5 bg-transparent border-0 cursor-pointer shrink-0"
                        />
                      )}
                    </div>
                  </PropRow>
                  <PropRow label="Linetype">
                    <select
                      value={commonLinetype}
                      onChange={(e) => {
                        if (e.target.value === '__MIXED__') return;
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          linetype: e.target.value as LinetypeName | 'BYLAYER',
                        }));
                      }}
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                    >
                      {commonLinetype === '__MIXED__' && (
                        <option value="__MIXED__">— Mixed —</option>
                      )}
                      <option value="BYLAYER">
                        ByLayer{commonLayerObj ? ` (${commonLayerObj.linetype})` : ''}
                      </option>
                      {LINETYPES.map((lt) => (
                        <option key={lt} value={lt}>
                          {lt}
                        </option>
                      ))}
                    </select>
                  </PropRow>
                  <PropRow label="Lineweight">
                    <select
                      value={commonLineweight === '__MIXED__' ? '__MIXED__' : String(commonLineweight)}
                      onChange={(e) => {
                        if (e.target.value === '__MIXED__') return;
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          lineweight: parseFloat(e.target.value),
                        }));
                      }}
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                    >
                      {commonLineweight === '__MIXED__' && (
                        <option value="__MIXED__">— Mixed —</option>
                      )}
                      <option value="-1">
                        ByLayer{commonLayerObj ? ` (${commonLayerObj.lineweight.toFixed(2)} mm)` : ''}
                      </option>
                      {LINEWEIGHTS.map((lw) => (
                        <option key={lw} value={String(lw)}>
                          {lw.toFixed(2)} mm
                        </option>
                      ))}
                    </select>
                  </PropRow>
                  <PropRow label="Transp. %">
                    <input
                      type="number"
                      min={0}
                      max={90}
                      placeholder={commonTransp === null ? 'Mixed' : undefined}
                      value={commonTransp === null ? '' : commonTransp}
                      onChange={(e) =>
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          transparency: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums placeholder-[#64748b]"
                    />
                  </PropRow>
                  <PropRow label="LT Scale">
                    <input
                      type="number"
                      min={0.05}
                      step={0.25}
                      placeholder={commonLtScale === null ? 'Mixed' : undefined}
                      value={commonLtScale === null ? '' : commonLtScale}
                      onChange={(e) =>
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          linetypeScale: Math.max(0.05, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums placeholder-[#64748b]"
                    />
                  </PropRow>
                  {primaryEntity && (
                    <>
                      <PropRow label="Annotative">
                        <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(primaryEntity.annotative)}
                            onChange={(e) =>
                              updateSelectedEntities((ent) => ({
                                ...ent,
                                annotative: e.target.checked,
                                annoScales:
                                  e.target.checked && (!ent.annoScales || ent.annoScales.length === 0)
                                    ? [doc.settings.annoScale || '1:1']
                                    : ent.annoScales,
                              }))
                            }
                            className="accent-[#38bdf8]"
                          />
                          <span>
                            {primaryEntity.annotative
                              ? (primaryEntity.annoScales || [doc.settings.annoScale || '1:1']).join(', ')
                              : 'No'}
                          </span>
                        </label>
                      </PropRow>
                      <PropRow label="Hyperlink">
                        <input
                          type="text"
                          placeholder="https:// or cadmaster://..."
                          value={primaryEntity.hyperlink || ''}
                          onChange={(e) =>
                            updateSelectedEntities((ent) => ({
                              ...ent,
                              hyperlink: e.target.value || undefined,
                            }))
                          }
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-[10.5px] font-mono-cad text-[#7dd3fc] placeholder-[#64748b]"
                        />
                      </PropRow>
                      {primaryEntity.isMarkup && (
                        <>
                          <PropRow label="Markup">
                            <select
                              value={primaryEntity.markupStatus || 'open'}
                              onChange={(e) =>
                                updateSelectedEntities((ent) => ({
                                  ...ent,
                                  markupStatus: e.target.value as 'open' | 'resolved',
                                }))
                              }
                              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                            >
                              <option value="open">Open Review</option>
                              <option value="resolved">Resolved</option>
                            </select>
                          </PropRow>
                          <PropRow label="Note">
                            <input
                              type="text"
                              value={primaryEntity.markupNote || ''}
                              onChange={(e) =>
                                updateSelectedEntities((ent) => ({ ...ent, markupNote: e.target.value }))
                              }
                              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                            />
                          </PropRow>
                        </>
                      )}
                    </>
                  )}
                </div>

                {/* Multi-Selection Geometry, Perimeter & Closed-Loop Area Detection */}
                {selectedEntities.length > 1 && selectionGeo && (
                  <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                    <div className="text-[10px] font-semibold text-[#94a3b8]">
                      SELECTION GEOMETRY &amp; AREA
                    </div>
                    <div className="space-y-1 text-[11px]">
                      <div className="flex justify-between text-[#94a3b8] gap-2">
                        <span>Total Length / Perim.</span>
                        <span className="text-[#38bdf8] font-mono-cad tabular-nums text-right">
                          {formatDualLength(selectionGeo.totalLength, doc.settings)}
                        </span>
                      </div>
                      {selectionGeo.directArea > 0 && (
                        <div className="flex justify-between text-[#94a3b8] gap-2">
                          <span>Closed Objects Area</span>
                          <span className="text-[#4ade80] font-mono-cad tabular-nums text-right">
                            {formatDualArea(selectionGeo.directArea, doc.settings)}
                          </span>
                        </div>
                      )}
                      {selectionGeo.bbox && (
                        <>
                          <div className="flex justify-between text-[#94a3b8] gap-2">
                            <span>Bounding Size (W×H)</span>
                            <span className="text-[#e2e8f0] font-mono-cad tabular-nums text-right">
                              {formatLinearValue(selectionGeo.bbox.maxX - selectionGeo.bbox.minX, { ...doc.settings, includeUnitSuffix: false })} ×{' '}
                              {formatLinearValue(selectionGeo.bbox.maxY - selectionGeo.bbox.minY, { ...doc.settings, includeUnitSuffix: false })}
                            </span>
                          </div>
                          <div className="flex justify-between text-[#94a3b8] text-[10px] gap-2">
                            <span>Bounds Min → Max</span>
                            <span className="text-[#cbd5e1] font-mono-cad tabular-nums text-right">
                              ({selectionGeo.bbox.minX.toFixed(1)}, {selectionGeo.bbox.minY.toFixed(1)}) → (
                              {selectionGeo.bbox.maxX.toFixed(1)}, {selectionGeo.bbox.maxY.toFixed(1)})
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {selectionGeo.closedLoops.map((loop, idx) => (
                      <div
                        key={`loop_${idx}`}
                        className="mt-1.5 p-2 rounded bg-[#0f2920]/70 border border-[#22c55e]/45 space-y-1 text-[11px]"
                      >
                        <div className="font-semibold text-[#4ade80] flex items-center justify-between">
                          <span>
                            {loop.isRectangle
                              ? 'Closed Rectangle Loop Detected'
                              : `Closed Loop #${idx + 1} Detected`}
                          </span>
                          <span className="text-[10px] text-[#86efac]">
                            {loop.vertices.length} corners
                          </span>
                        </div>
                        <div className="flex justify-between text-[#bbf7d0] gap-2">
                          <span>Enclosed Area</span>
                          <span className="font-bold text-white font-mono-cad tabular-nums text-right">
                            {formatDualArea(loop.area, doc.settings)}
                          </span>
                        </div>
                        {loop.isRectangle && loop.rectWidth !== undefined && loop.rectHeight !== undefined && (
                          <div className="flex justify-between text-[#bbf7d0] gap-2">
                            <span>Loop Width × Height</span>
                            <span className="font-mono-cad tabular-nums text-white text-right">
                              {formatLinearValue(loop.rectWidth, { ...doc.settings, includeUnitSuffix: false })} ×{' '}
                              {formatLinearValue(loop.rectHeight, { ...doc.settings, includeUnitSuffix: false })}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-[#bbf7d0] gap-2">
                          <span>Loop Perimeter</span>
                          <span className="font-mono-cad tabular-nums text-right">
                            {formatDualLength(loop.perimeter, doc.settings)}
                          </span>
                        </div>
                      </div>
                    ))}

                    {canJoinSelection && onJoinSelection && (
                      <button
                        type="button"
                        onClick={onJoinSelection}
                        className="w-full mt-1 py-1.5 px-2 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3c4658] text-[#e2e8f0] text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Combine size={12} />
                        Join Selected into Polyline
                      </button>
                    )}
                  </div>
                )}

                {/* Geometry Inspector for Single Entity */}
                {primaryEntity && (
                  <GeometryInspector
                    entity={primaryEntity}
                    blocks={doc.blocks}
                    dimStyles={doc.dimStyles}
                    textStyles={doc.textStyles}
                    mleaderStyles={doc.mleaderStyles || []}
                    units={doc.settings.units}
                    precision={doc.settings.precision}
                    settings={doc.settings}
                    onOpenDimStyle={onOpenDimStyle}
                    onOpenSystemModal={onOpenSystemModal}
                    onRunCommand={onRunCommand}
                    onEditLeader={onEditLeader}
                    onChange={(nextEnt) =>
                      onUpdateDocument(
                        (prev) => {
                          if (editingPaperSpace && activeLayout) {
                            return {
                              ...prev,
                              layouts: prev.layouts.map((l) =>
                                l.id === activeLayout.id
                                  ? {
                                      ...l,
                                      paperEntities: (l.paperEntities || []).map((e) =>
                                        e.id === nextEnt.id ? nextEnt : e
                                      ),
                                    }
                                  : l
                              ),
                            };
                          }
                          return {
                            ...prev,
                            entities: prev.entities.map((e) => (e.id === nextEnt.id ? nextEnt : e)),
                          };
                        },
                        true
                      )
                    }
                  />
                )}
              </div>
            ) : (selectedViewport || (isPaperSpace && activeViewportId ? activeLayout.viewports.find((vp) => vp.id === activeViewportId) || null : null)) && activeLayout ? (
              (() => {
                const inspectedVp = (selectedViewport || activeLayout.viewports.find((vp) => vp.id === activeViewportId))!;
                return (
                  <div className="space-y-2">
                    <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-semibold text-[#f59e0b]">PAPER VIEWPORT</span>
                        <div className="flex items-center gap-1">
                          {onEnterMspace && selectedViewport && (
                            <button
                              type="button"
                              onClick={() => onEnterMspace(inspectedVp.id)}
                              className="px-1.5 py-0.5 rounded bg-[#38bdf8]/20 hover:bg-[#38bdf8] text-[#38bdf8] hover:text-[#0f172a] border border-[#38bdf8]/50 text-[10px] font-semibold"
                            >
                              Enter MSPACE
                            </button>
                          )}
                          {onMaximizeViewport && (
                            <button
                              type="button"
                              onClick={() => onMaximizeViewport(inspectedVp.id)}
                              title="Maximize Viewport (VPMAX)"
                              className="px-1.5 py-0.5 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#cbd5e1] border border-[#3c4658] text-[10px] font-semibold"
                            >
                              Max
                            </button>
                          )}
                          {onSelectViewport && selectedViewport && (
                            <button
                              type="button"
                              onClick={() => onSelectViewport(null)}
                              className="text-[10px] text-[#94a3b8] hover:text-white px-1"
                            >
                              Deselect
                            </button>
                          )}
                        </div>
                      </div>
                      <PropRow label="Name">
                        <input
                          type="text"
                          value={inspectedVp.name || 'Viewport'}
                          onChange={(e) =>
                            updateViewportById(activeLayout.id, inspectedVp.id, { name: e.target.value }, false)
                          }
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                        />
                      </PropRow>
                      <PropRow label="Display On">
                        <label className="flex items-center gap-1.5 text-[11px] text-[#e2e8f0] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={inspectedVp.on !== false}
                            onChange={(e) =>
                              updateViewportById(activeLayout.id, inspectedVp.id, { on: e.target.checked })
                            }
                            className="accent-[#38bdf8]"
                          />
                          <span>{inspectedVp.on !== false ? 'Yes (On)' : 'No (Viewport Off)'}</span>
                        </label>
                      </PropRow>
                      <PropRow label="Display Lock">
                        <label className="flex items-center gap-1.5 text-[11px] text-[#e2e8f0] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(inspectedVp.locked)}
                            onChange={(e) =>
                              updateViewportById(activeLayout.id, inspectedVp.id, { locked: e.target.checked })
                            }
                            className="accent-[#38bdf8]"
                          />
                          <span>{inspectedVp.locked ? 'Locked (Yes)' : 'Unlocked (No)'}</span>
                        </label>
                      </PropRow>
                      <PropRow label="Show Border">
                        <label className="flex items-center gap-1.5 text-[11px] text-[#e2e8f0] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={inspectedVp.showBorder !== false}
                            onChange={(e) =>
                              updateViewportById(activeLayout.id, inspectedVp.id, { showBorder: e.target.checked })
                            }
                            className="accent-[#38bdf8]"
                          />
                          <span>{inspectedVp.showBorder !== false ? 'Visible' : 'Hidden'}</span>
                        </label>
                      </PropRow>
                      <PropRow label="VP Grid">
                        <select
                          value={
                            inspectedVp.showGrid === undefined
                              ? 'inherit'
                              : inspectedVp.showGrid
                                ? 'on'
                                : 'off'
                          }
                          onChange={(e) => {
                            const v = e.target.value;
                            updateViewportById(activeLayout.id, inspectedVp.id, {
                              showGrid: v === 'inherit' ? undefined : v === 'on',
                            });
                          }}
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                        >
                          <option value="inherit">Inherit Drawing ({doc.settings.grid ? 'On' : 'Off'})</option>
                          <option value="on">Force Grid On</option>
                          <option value="off">Force Grid Off</option>
                        </select>
                      </PropRow>
                      <PropRow label="VP Background">
                        <div className="flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-[#13161c] border border-[#2c3340]">
                          <span className="w-3.5 h-3.5 rounded-xs border border-[#64748b] bg-white shrink-0" />
                          <span className="text-[10.5px] text-[#e2e8f0] font-mono-cad truncate">
                            #FFFFFF · Always White
                          </span>
                        </div>
                      </PropRow>
                      <PropRow label="Visual Style">
                        <select
                          value={inspectedVp.visualStyle || doc.settings.visualStyle || '2d_wireframe'}
                          onChange={(e) =>
                            updateViewportById(activeLayout.id, inspectedVp.id, {
                              visualStyle: e.target.value as VisualStyleId,
                            })
                          }
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                        >
                          <option value="2d_wireframe">2D Wireframe</option>
                          <option value="shaded_fills">Shaded with Fills</option>
                          <option value="technical_blueprint">Technical Blueprint</option>
                          <option value="monochrome_cad">Monochrome CAD</option>
                          <option value="xray">X-Ray Ghosted</option>
                          <option value="high_contrast">High Contrast</option>
                        </select>
                      </PropRow>
                      <PropRow label="VP Scale">
                        <ViewportScaleDropdown
                          viewport={inspectedVp}
                          scaleOptions={viewportScaleOptions}
                          locked={Boolean(inspectedVp.locked)}
                          onApplyScale={(nextScale, nextAnnoRatio) =>
                            updateViewportById(activeLayout.id, inspectedVp.id, {
                              modelScale: nextScale,
                              annoScaleRatio:
                                nextAnnoRatio ?? Math.max(0.01, Math.round((1 / Math.max(1e-6, nextScale)) * 100) / 100),
                            })
                          }
                          onFitExtents={() => fitViewportToModelExtents(activeLayout.id, inspectedVp)}
                          onOpenConfigDialog={() => setScaleConfigVpId(inspectedVp.id)}
                        />
                      </PropRow>
                      <PropRow label="Anno Scale">
                        <select
                          value={String(inspectedVp.annoScaleRatio || Math.round(1 / Math.max(1e-6, inspectedVp.modelScale)))}
                          onChange={(e) =>
                            updateViewportById(activeLayout.id, inspectedVp.id, {
                              annoScaleRatio: Math.max(0.01, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                        >
                          {(doc.annoScaleList || []).map((sc) => (
                            <option key={sc.name} value={String(sc.ratio)}>
                              {sc.name} (×{sc.ratio})
                            </option>
                          ))}
                          {!(doc.annoScaleList || []).some(
                            (sc) =>
                              Math.abs(
                                sc.ratio -
                                  (inspectedVp.annoScaleRatio ||
                                    Math.round(1 / Math.max(1e-6, inspectedVp.modelScale)))
                              ) < 1e-4
                          ) && (
                            <option
                              value={String(
                                inspectedVp.annoScaleRatio ||
                                  Math.round(1 / Math.max(1e-6, inspectedVp.modelScale))
                              )}
                            >
                              1:
                              {inspectedVp.annoScaleRatio ||
                                Math.round(1 / Math.max(1e-6, inspectedVp.modelScale))}
                            </option>
                          )}
                        </select>
                      </PropRow>
                      <PropRow label="Twist Angle °">
                        <NumInput
                          value={inspectedVp.twistAngle || 0}
                          precision={1}
                          onCommit={(twistAngle) =>
                            updateViewportById(activeLayout.id, inspectedVp.id, { twistAngle })
                          }
                        />
                      </PropRow>
                      <PropRow label="Sheet X / Y">
                        <div className="grid grid-cols-2 gap-1">
                          <NumInput
                            value={inspectedVp.x}
                            precision={1}
                            onCommit={(x) => updateViewportById(activeLayout.id, inspectedVp.id, { x })}
                          />
                          <NumInput
                            value={inspectedVp.y}
                            precision={1}
                            onCommit={(y) => updateViewportById(activeLayout.id, inspectedVp.id, { y })}
                          />
                        </div>
                      </PropRow>
                      <PropRow label="Size W / H">
                        <div className="grid grid-cols-2 gap-1">
                          <NumInput
                            value={inspectedVp.width}
                            precision={1}
                            onCommit={(width) =>
                              updateViewportById(activeLayout.id, inspectedVp.id, { width: Math.max(10, width) })
                            }
                          />
                          <NumInput
                            value={inspectedVp.height}
                            precision={1}
                            onCommit={(height) =>
                              updateViewportById(activeLayout.id, inspectedVp.id, { height: Math.max(10, height) })
                            }
                          />
                        </div>
                      </PropRow>
                      <PropRow label="View Center">
                        {inspectedVp.locked ? (
                          <div className="text-[10.5px] text-[#fbbf24] font-mono-cad">
                            Locked ({inspectedVp.modelCenter.x.toFixed(1)}, {inspectedVp.modelCenter.y.toFixed(1)})
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-1">
                            <NumInput
                              value={inspectedVp.modelCenter.x}
                              precision={2}
                              onCommit={(cx) =>
                                updateViewportById(activeLayout.id, inspectedVp.id, {
                                  modelCenter: { ...inspectedVp.modelCenter, x: cx },
                                })
                              }
                            />
                            <NumInput
                              value={inspectedVp.modelCenter.y}
                              precision={2}
                              onCommit={(cy) =>
                                updateViewportById(activeLayout.id, inspectedVp.id, {
                                  modelCenter: { ...inspectedVp.modelCenter, y: cy },
                                })
                              }
                            />
                          </div>
                        )}
                      </PropRow>
                      <div className="space-y-1 pt-1 border-t border-[#282f3c]">
                        <div className="text-[10px] font-semibold text-[#94a3b8]">VP LAYER VISIBILITY (VP FREEZE)</div>
                        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                          {doc.layers.map((layer) => {
                            const isHidden = (inspectedVp.hiddenLayerIds || []).includes(layer.id);
                            return (
                              <button
                                key={layer.id}
                                type="button"
                                onClick={() => {
                                  const prevHidden = inspectedVp.hiddenLayerIds || [];
                                  const nextHidden = isHidden
                                    ? prevHidden.filter((id) => id !== layer.id)
                                    : [...prevHidden, layer.id];
                                  updateViewportById(activeLayout.id, inspectedVp.id, {
                                    hiddenLayerIds: nextHidden,
                                  });
                                }}
                                title={isHidden ? `VP Thaw "${layer.name}" in this viewport` : `VP Freeze "${layer.name}" in this viewport`}
                                className={`px-1.5 py-0.5 rounded text-[10px] border flex items-center gap-1 ${
                                  isHidden
                                    ? 'bg-[#11151b] border-[#334155] text-[#64748b] line-through'
                                    : 'bg-[#252c38] border-[#3c4658] text-[#e2e8f0]'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-xs shrink-0"
                                  style={{ backgroundColor: layer.color }}
                                />
                                <span>{layer.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(inspectedVp.locked)}
                        onClick={() => fitViewportToModelExtents(activeLayout.id, inspectedVp)}
                        className="w-full py-1 px-2 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3c4658] text-[#e2e8f0] text-[11px] font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none"
                      >
                        {inspectedVp.locked ? 'Viewport Locked (Unlock to Fit)' : 'Center & Fit Model Extents'}
                      </button>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2.5 space-y-2 text-[#94a3b8]">
                <p>
                  {editingPaperSpace
                    ? 'Select a sheet annotation or click a Viewport border in Paper Space—or double-click inside a viewport to edit Model Space (MSPACE).'
                    : <>Select any object in Model Space—or toggle <span className="text-[#38bdf8] font-semibold">+Multi</span> / hold <span className="text-white">Shift</span> to select multiple objects (e.g. 4 lines forming a rectangle to inspect total enclosed area).</>}
                </p>
                <div className="pt-2 border-t border-[#2f3643] space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span>Active Layer:</span>
                    <span className="text-white font-medium">
                      {doc.layers.find((l) => l.id === doc.activeLayerId)?.name || '0'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Total Entities:</span>
                    <span className="text-white tabular-nums">{activeSpaceEntities.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Drawing Units:</span>
                    <span className="text-white">
                      {getUnitDefinition(doc.settings.units).name} ({doc.settings.linearUnitFormat || 'Decimal'})
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Civil 3D & Terrain Surface Quick Properties */}
            {(isWorld3dWorkspace || cogoPointsList.length > 0 || civilAlignmentsList.length > 0) && (
              <div className="space-y-2 bg-[#161b24] border border-emerald-500/45 rounded p-2">
                <div className="flex items-center justify-between gap-1 border-b border-[#2b3444] pb-1.5">
                  <span className="font-semibold text-emerald-400 truncate text-[11px]">
                    CIVIL 3D &amp; 3D WORLD
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeTab('civil3d')}
                    className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-emerald-600 hover:text-white text-[10px] text-emerald-300"
                  >
                    Toolspace
                  </button>
                </div>

                <PropRow label="Surface Style">
                  <select
                    value={civilCfg.surfaceStyle}
                    onChange={(e) =>
                      patchCivil3dSettings({
                        surfaceStyle: e.target.value as typeof civilCfg.surfaceStyle,
                      })
                    }
                    className="w-full bg-[#12161d] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                  >
                    <option value="shaded_contours">Shaded + Contours</option>
                    <option value="triangles">TIN Triangles</option>
                    <option value="slope_analysis">Slope Analysis</option>
                    <option value="cut_fill">Cut / Fill Bands</option>
                  </select>
                </PropRow>

                <PropRow label={`Vert Exag (${civilCfg.verticalExaggeration.toFixed(1)}×)`}>
                  <input
                    type="range"
                    min={0.5}
                    max={10}
                    step={0.5}
                    value={civilCfg.verticalExaggeration}
                    onChange={(e) =>
                      patchCivil3dSettings({ verticalExaggeration: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-400"
                  />
                </PropRow>

                <PropRow label="Contour Int">
                  <select
                    value={civilCfg.contourInterval}
                    onChange={(e) =>
                      patchCivil3dSettings({ contourInterval: Number(e.target.value) })
                    }
                    className="w-full bg-[#12161d] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                  >
                    <option value={0.5}>0.5</option>
                    <option value={1}>1.0</option>
                    <option value={2}>2.0</option>
                    <option value={5}>5.0</option>
                  </select>
                </PropRow>

                <PropRow label="Corridor Width">
                  <NumInput
                    value={civilCfg.corridorWidth}
                    onCommit={(v) =>
                      patchCivil3dSettings({ corridorWidth: Math.max(2, v) }, true)
                    }
                  />
                </PropRow>

                <PropRow label="Datum Elev">
                  <NumInput
                    value={civilCfg.designDatumElev}
                    onCommit={(v) => patchCivil3dSettings({ designDatumElev: v }, true)}
                  />
                </PropRow>

                {civilAlignmentsList.length > 0 && (() => {
                  const activeAl = civilAlignmentsList[Math.min(selectedAlignmentIdx, civilAlignmentsList.length - 1)];
                  const updateActiveAl = (patch: Partial<typeof activeAl>) => {
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        civilAlignments: (prev.civilAlignments || []).map((al) =>
                          al.id === activeAl.id ? { ...al, ...patch } : al
                        ),
                      }),
                      true
                    );
                  };
                  return (
                    <div className="pt-1.5 border-t border-[#29303d] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-sky-300">
                          ACTIVE ALIGNMENT
                        </span>
                        {civilAlignmentsList.length > 1 && (
                          <select
                            value={selectedAlignmentIdx}
                            onChange={(e) => setSelectedAlignmentIdx(Number(e.target.value))}
                            className="bg-[#12161d] border border-[#343b48] rounded px-1 py-0.5 text-[10px] text-white"
                          >
                            {civilAlignmentsList.map((a, idx) => (
                              <option key={a.id} value={idx}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                      <PropRow label="Name">
                        <input
                          type="text"
                          value={activeAl.name}
                          onChange={(e) => updateActiveAl({ name: e.target.value })}
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-[11px] text-white"
                        />
                      </PropRow>
                      <div className="grid grid-cols-3 gap-1">
                        <label className="text-[10px] text-[#94a3b8]">
                          Speed km/h
                          <NumInput
                            value={activeAl.designSpeedKmh}
                            precision={0}
                            onCommit={(v) => updateActiveAl({ designSpeedKmh: Math.max(20, v) })}
                          />
                        </label>
                        <label className="text-[10px] text-[#94a3b8]">
                          Gauge mm
                          <NumInput
                            value={activeAl.gaugeMm}
                            precision={0}
                            onCommit={(v) => updateActiveAl({ gaugeMm: Math.max(600, v) })}
                          />
                        </label>
                        <label className="text-[10px] text-[#94a3b8]">
                          Max Cant
                          <NumInput
                            value={activeAl.maxCantMm}
                            precision={0}
                            onCommit={(v) => updateActiveAl({ maxCantMm: Math.max(0, v) })}
                          />
                        </label>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {activeTab === 'blocks' && (() => {
          const allBlocks = Object.values(doc.blocks);
          const siCount = allBlocks.filter((b) => inferBlockUnitInfo(b).unitSystem === 'SI').length;
          const fpsCount = allBlocks.filter((b) => inferBlockUnitInfo(b).unitSystem === 'FPS').length;
          const filteredBlocks = allBlocks.filter((blk) => {
            const info = inferBlockUnitInfo(blk);
            if (blockUnitFilter === 'SI' && info.unitSystem !== 'SI') return false;
            if (blockUnitFilter === 'FPS' && info.unitSystem !== 'FPS') return false;
            const cat = blk.category || 'General';
            if (blockCategoryFilter !== 'ALL' && cat !== blockCategoryFilter) return false;
            const q = blockSearch.trim().toLowerCase();
            if (!q) return true;
            return (
              blk.name.toLowerCase().includes(q) ||
              (blk.description || '').toLowerCase().includes(q) ||
              (blk.standard || '').toLowerCase().includes(q) ||
              info.unitSystem.toLowerCase().includes(q) ||
              info.unit.toLowerCase().includes(q) ||
              cat.toLowerCase().includes(q)
            );
          });

          return (
          <div className="space-y-2.5">
            <div className="flex flex-col gap-1.5">
              <button
                onClick={onCreateBlockFromSelection}
                disabled={selectedIds.size === 0}
                className="w-full py-1.5 px-2 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] disabled:opacity-40 disabled:pointer-events-none border border-[#3e4756] rounded font-medium text-xs transition-colors"
              >
                Create Block from Selection ({selectedIds.size})
              </button>
              <div className="grid grid-cols-3 gap-1">
                {onRunCommand && (
                  <button
                    type="button"
                    onClick={() => onRunCommand('ATTDEF')}
                    className="py-1 px-1.5 bg-[#1b222d] hover:bg-[#2a3444] border border-[#343d4d] rounded text-[10.5px] text-[#7dd3fc] flex items-center justify-center gap-1"
                  >
                    <Tag size={10} /> ATTDEF
                  </button>
                )}
                {onOpenSystemModal && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenSystemModal('bedit')}
                      className="py-1 px-1.5 bg-[#1b222d] hover:bg-[#2a3444] border border-[#343d4d] rounded text-[10.5px] text-[#cbd5e1]"
                    >
                      BEDIT...
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSystemModal('wblock')}
                      className="py-1 px-1.5 bg-[#1b222d] hover:bg-[#2a3444] border border-[#343d4d] rounded text-[10.5px] text-[#cbd5e1]"
                    >
                      WBLOCK...
                    </button>
                  </>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => installUniversalPresetBlocks(prev, false, 'SI').nextDoc, true)}
                  className="py-1 px-1.5 bg-[#112432] hover:bg-[#193549] border border-[#0284c7]/50 text-[#7dd3fc] rounded text-[10px] font-medium whitespace-nowrap"
                  title="Install Universal SI (Metric mm/ISO/IEC/UIC) block presets"
                >
                  + SI Blocks
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateDocument((prev) => installUniversalPresetBlocks(prev, false, 'FPS').nextDoc, true)}
                  className="py-1 px-1.5 bg-[#231d12] hover:bg-[#332917] border border-[#f59e0b]/45 text-[#fcd34d] rounded text-[10px] font-medium whitespace-nowrap"
                  title="Install Universal FPS (Imperial in/ft/AIA/AISC/ASME) block presets"
                >
                  + FPS Blocks
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onRunCommand) {
                      onRunCommand('UNIVERSALBLOCKS');
                    } else {
                      onUpdateDocument((prev) => installUniversalPresetBlocks(prev, false, 'BOTH').nextDoc, true);
                    }
                  }}
                  className="py-1 px-1.5 bg-[#1b222d] hover:bg-[#2a3444] border border-[#343d4d] text-[#e2e8f0] rounded text-[10px] font-medium whitespace-nowrap"
                  title="Install all SI + FPS Universal Blocks across all engineering disciplines"
                >
                  + All (SI+FPS)
                </button>
              </div>
              {onImportBlockFromFile && (
                <button
                  type="button"
                  onClick={onImportBlockFromFile}
                  className="w-full py-1 px-2 bg-[#1c232f] hover:bg-[#38bdf8]/20 border border-[#38bdf8]/45 text-[#7dd3fc] rounded font-medium text-[10.5px] transition-colors"
                >
                  Import Block from File (.DWG / .DXF)
                </button>
              )}
            </div>

            <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
              <div className="grid grid-cols-2 gap-1.5">
                <label className="text-[10px] text-[#94a3b8]">
                  Insert Scale
                  <input
                    type="number"
                    step={0.1}
                    min={0.01}
                    value={blockScale}
                    onChange={(e) => setBlockScale(Math.max(0.01, parseFloat(e.target.value) || 1))}
                    className="mt-0.5 w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                  />
                </label>
                <label className="text-[10px] text-[#94a3b8]">
                  Rotation (°)
                  <input
                    type="number"
                    step={15}
                    value={blockRot}
                    onChange={(e) => setBlockRot(parseFloat(e.target.value) || 0)}
                    className="mt-0.5 w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#28303d] text-[10px]">
                <label className="flex items-center gap-1.5 cursor-pointer text-[#cbd5e1]">
                  <input
                    type="checkbox"
                    checked={autoUnitScale}
                    onChange={(e) => setAutoUnitScale(e.target.checked)}
                    className="accent-[#38bdf8]"
                  />
                  <span>Auto-Scale Units (INSUNITS)</span>
                </label>
                <span className="text-[#94a3b8] tabular-nums">
                  Doc: {doc.settings.units}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1 bg-[#13161c] p-0.5 rounded border border-[#2c3340]">
                {(
                  [
                    { id: 'ALL', label: `All (${allBlocks.length})` },
                    { id: 'SI', label: `SI Metric (${siCount})` },
                    { id: 'FPS', label: `FPS Imp (${fpsCount})` },
                  ] as const
                ).map((tab) => {
                  const active = blockUnitFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBlockUnitFilter(tab.id)}
                      className={`py-1 px-1 rounded text-[10px] font-medium transition-colors tabular-nums whitespace-nowrap ${
                        active
                          ? tab.id === 'FPS'
                            ? 'bg-[#f59e0b]/20 text-[#fde68a]'
                            : 'bg-[#38bdf8]/20 text-white'
                          : 'text-[#94a3b8] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#64748b]" />
                <input
                  type="text"
                  value={blockSearch}
                  onChange={(e) => setBlockSearch(e.target.value)}
                  placeholder="Search SI/FPS blocks or standards..."
                  className="w-full bg-[#13161c] border border-[#2f3643] rounded pl-6 pr-2 py-1 text-[11px] text-white placeholder:text-[#64748b]"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {(['ALL', ...UNIVERSAL_BLOCK_CATEGORIES] as const).map((cat) => {
                  const active = blockCategoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBlockCategoryFilter(cat)}
                      className={`px-1.5 py-0.5 rounded text-[9.5px] border transition-colors ${
                        active
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white font-medium'
                          : 'bg-[#171b22] border-[#2c3340] text-[#94a3b8] hover:text-white'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Disciplines' : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              {filteredBlocks.length === 0 ? (
                <div className="text-[11px] text-[#64748b] py-4 text-center border border-dashed border-[#2c3340] rounded">
                  No blocks match current SI/FPS or discipline filter.
                </div>
              ) : (
                filteredBlocks.map((blk) => {
                  const unitInfo = inferBlockUnitInfo(blk);
                  const insFactor = computeBlockInsertUnitFactor(blk, doc.settings.units);
                  const effectiveScale = blockScale * (autoUnitScale ? insFactor : 1);
                  const hasUnitScaling = autoUnitScale && Math.abs(insFactor - 1) > 1e-4;
                  const metaLine = [
                    blk.category || 'General',
                    `${unitInfo.unitSystem} · ${unitInfo.unit}`,
                    `${blk.entities.length} obj`,
                    (blk.attributes?.length || 0) > 0 ? `${blk.attributes!.length} attr` : null,
                    hasUnitScaling ? `×${Number(insFactor.toPrecision(4))}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={blk.name}
                      className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <BlockPreviewThumb block={blk} />
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-1.5 min-w-0">
                            <span className="font-semibold text-[#e2e8f0] text-[11px] truncate">{blk.name}</span>
                            <span
                              className={`text-[9.5px] font-medium shrink-0 ${
                                unitInfo.unitSystem === 'FPS'
                                  ? 'text-[#fbbf24]'
                                  : unitInfo.unitSystem === 'SI'
                                    ? 'text-[#38bdf8]'
                                    : 'text-[#94a3b8]'
                              }`}
                            >
                              {unitInfo.unitSystem}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-[#7c8ea6] truncate tabular-nums">
                            {metaLine}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] truncate">
                            {blk.description || 'Reusable block'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {onOpenSystemModal && (
                          <button
                            type="button"
                            onClick={() => onOpenSystemModal('bedit', { blockName: blk.name })}
                            className="px-1.5 py-1 bg-[#242b38] hover:bg-[#323c4e] text-[#cbd5e1] rounded text-[10px]"
                          >
                            Edit
                          </button>
                        )}
                        <button
                          onClick={() => onInsertBlock(blk.name, effectiveScale, blockRot)}
                          title={
                            hasUnitScaling
                              ? `Insert ${blk.name} (${unitInfo.unit} -> ${doc.settings.units}, scale ${Number(effectiveScale.toPrecision(4))})`
                              : `Insert ${blk.name} (${unitInfo.unit})`
                          }
                          className="px-2 py-1 bg-[#38bdf8]/15 hover:bg-[#38bdf8] text-[#38bdf8] hover:text-[#0f172a] border border-[#38bdf8]/40 rounded text-[11px] font-medium shrink-0 transition-colors"
                        >
                          Insert
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          );
        })()}

        {activeTab === 'groups' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between bg-[#1b1f27] border border-[#2f3643] rounded p-2">
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-[#e2e8f0]">
                <input
                  type="checkbox"
                  checked={doc.settings.pickStyleGroup !== false}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({ ...prev, settings: { ...prev.settings, pickStyleGroup: e.target.checked } }),
                      false
                    )
                  }
                  className="accent-[#38bdf8]"
                />
                <span>Group Selection (PICKSTYLE)</span>
              </label>
              {onOpenSystemModal && (
                <button
                  type="button"
                  onClick={() => onOpenSystemModal('group')}
                  className="text-[10px] text-[#38bdf8] hover:underline"
                >
                  Manager...
                </button>
              )}
            </div>

            <div className="flex gap-1">
              <input
                type="text"
                placeholder="Group name (*A1)..."
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                className="flex-1 min-w-0 bg-[#15181e] border border-[#363d4a] rounded px-2 py-1 text-xs text-white"
              />
              <button
                type="button"
                disabled={selectedIds.size < 2}
                onClick={() => {
                  const ids = Array.from(selectedIds);
                  const grp = createGroupFromIds(newGroupName, ids, doc.groups || []);
                  onUpdateDocument(
                    (prev) => ({
                      ...prev,
                      groups: [...(prev.groups || []), grp],
                      entities: prev.entities.map((e) => (selectedIds.has(e.id) ? { ...e, groupId: grp.id } : e)),
                    }),
                    true
                  );
                  setNewGroupName('');
                }}
                className="px-2.5 py-1 rounded bg-[#38bdf8] disabled:opacity-40 text-[#0f172a] font-semibold text-[11px]"
              >
                Group ({selectedIds.size})
              </button>
            </div>

            <div className="space-y-1.5">
              {(doc.groups || []).length === 0 ? (
                <div className="p-4 text-center text-[#64748b] bg-[#1b1f27] border border-[#2f3643] rounded">
                  Select 2+ entities and click Group to keep objects linked together.
                </div>
              ) : (
                (doc.groups || []).map((grp) => (
                  <div key={grp.id} className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white truncate">{grp.name}</span>
                      <span className="text-[10px] font-mono-cad text-[#38bdf8]">{grp.entityIds.length} obj</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectIds(new Set(grp.entityIds))}
                        className="flex-1 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#cbd5e1] text-[10.5px]"
                      >
                        Select
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDocument(
                            (prev) => ({
                              ...prev,
                              groups: (prev.groups || []).map((g) =>
                                g.id === grp.id ? { ...g, selectable: !g.selectable } : g
                              ),
                            }),
                            true
                          )
                        }
                        className="px-2 py-0.5 rounded bg-[#232b38] text-[#cbd5e1] text-[10.5px]"
                      >
                        {grp.selectable ? 'Linked' : 'Split'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const idSet = new Set(grp.entityIds);
                          onUpdateDocument(
                            (prev) => ({
                              ...prev,
                              groups: (prev.groups || []).filter((g) => g.id !== grp.id),
                              entities: prev.entities.map((e) =>
                                e.groupId === grp.id || idSet.has(e.id) ? { ...e, groupId: undefined } : e
                              ),
                            }),
                            true
                          );
                        }}
                        className="px-2 py-0.5 rounded bg-[#2c1d22] hover:bg-[#4b232d] text-[#fca5a5] text-[10.5px]"
                      >
                        Ungroup
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'xrefs' && (
          <div className="space-y-2.5">
            {onOpenSystemModal && (
              <button
                type="button"
                onClick={() => onOpenSystemModal('xref')}
                className="w-full py-1.5 px-2 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] rounded font-semibold text-xs flex items-center justify-center gap-1.5"
              >
                <Link2 size={13} /> Attach / Manage XREF...
              </button>
            )}
            {(doc.xrefs || []).length === 0 ? (
              <div className="p-4 text-center text-[#64748b] bg-[#1b1f27] border border-[#2f3643] rounded">
                No external references attached. Attach .DWG, .DXF, .SVG, or .CADMASTER underlays.
              </div>
            ) : (
              (doc.xrefs || []).map((x) => (
                <div key={x.id} className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white truncate">{x.name}</span>
                    <span className={`text-[10px] uppercase ${x.status === 'loaded' ? 'text-[#4ade80]' : 'text-[#94a3b8]'}`}>
                      {x.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#94a3b8] truncate">
                    {x.fileName} · {x.entities.length} objects · Fade {x.fade}%
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            xrefs: (prev.xrefs || []).map((item) =>
                              item.id === x.id
                                ? { ...item, status: item.status === 'loaded' ? 'unloaded' : 'loaded' }
                                : item
                            ),
                          }),
                          true
                        )
                      }
                      className="flex-1 py-0.5 rounded bg-[#232b38] hover:bg-[#313c4f] text-[#cbd5e1] text-[10.5px]"
                    >
                      {x.status === 'loaded' ? 'Unload' : 'Reload'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateDocument((prev) => bindXrefAsBlock(prev, x.id), true)}
                      className="px-2 py-0.5 rounded bg-[#0f2936] hover:bg-[#173e52] text-[#7dd3fc] text-[10.5px]"
                    >
                      Bind
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDocument(
                          (prev) => ({ ...prev, xrefs: (prev.xrefs || []).filter((item) => item.id !== x.id) }),
                          true
                        )
                      }
                      className="px-2 py-0.5 rounded bg-[#2c1d22] text-[#fca5a5] text-[10.5px]"
                    >
                      Detach
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'markups' && (() => {
          const markups = activeSpaceEntities.filter((e) => e.isMarkup);
          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between bg-[#1b1f27] border border-[#2f3643] rounded p-2">
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-[#e2e8f0]">
                  <input
                    type="checkbox"
                    checked={doc.settings.showMarkups !== false}
                    onChange={(e) =>
                      onUpdateDocument(
                        (prev) => ({ ...prev, settings: { ...prev.settings, showMarkups: e.target.checked } }),
                        false
                      )
                    }
                    className="accent-[#38bdf8]"
                  />
                  <span>Show Markup Overlay</span>
                </label>
                <span className="text-[10px] font-mono-cad text-[#f472b6]">{markups.length} items</span>
              </div>

              {onRunCommand && (
                <div className="grid grid-cols-2 gap-1">
                  <button type="button" onClick={() => onRunCommand('REVCLOUD')} className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#e2e8f0] text-[10.5px]">Rev Cloud</button>
                  <button type="button" onClick={() => onRunCommand('MARKUP_CALLOUT')} className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#e2e8f0] text-[10.5px]">Callout</button>
                  <button type="button" onClick={() => onRunCommand('MARKUP_HIGHLIGHT')} className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#e2e8f0] text-[10.5px]">Highlight</button>
                  <button type="button" onClick={() => onRunCommand('MARKUP_STAMP')} className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#e2e8f0] text-[10.5px]">Review Stamp</button>
                  <button type="button" onClick={() => onRunCommand('MARKUP_FREEHAND')} className="col-span-2 py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#e2e8f0] text-[10.5px]">Freehand Redline Sketch</button>
                </div>
              )}

              <div className="space-y-1.5">
                {markups.length === 0 ? (
                  <div className="p-4 text-center text-[#64748b] bg-[#1b1f27] border border-[#2f3643] rounded">
                    No redline markups yet. Use Rev Cloud, Callout, Highlight, Stamp, or Freehand above.
                  </div>
                ) : (
                  markups.map((mk) => (
                    <div key={mk.id} className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white uppercase text-[10px]">
                          {mk.type} {mk.markupAuthor ? `· ${mk.markupAuthor}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateDocument(
                              (prev) => ({
                                ...prev,
                                entities: prev.entities.map((e) =>
                                  e.id === mk.id
                                    ? { ...e, markupStatus: e.markupStatus === 'resolved' ? 'open' : 'resolved' }
                                    : e
                                ),
                              }),
                              true
                            )
                          }
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold uppercase ${
                            mk.markupStatus === 'resolved'
                              ? 'bg-[#143326] text-[#4ade80]'
                              : 'bg-[#3b1f2b] text-[#f472b6]'
                          }`}
                        >
                          {mk.markupStatus || 'open'}
                        </button>
                      </div>
                      {(mk.markupNote || ('text' in mk && mk.text)) && (
                        <div className="text-[11px] text-[#cbd5e1] truncate">
                          {mk.markupNote || ('text' in mk ? mk.text : '')}
                        </div>
                      )}
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectIds(new Set([mk.id]));
                            onZoomToEntity(mk);
                          }}
                          className="px-2 py-0.5 rounded bg-[#232b38] text-[#7dd3fc] text-[10px]"
                        >
                          Zoom
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })()}

        {activeTab === 'design' && (
          <div className="space-y-2.5">
            <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-semibold text-[#94a3b8]">DRAWING UNITS &amp; GRID</div>
                {onOpenUnits && (
                  <button
                    type="button"
                    onClick={onOpenUnits}
                    className="text-[10px] text-[#38bdf8] hover:underline font-medium"
                  >
                    Convert / Manager...
                  </button>
                )}
              </div>
              <PropRow label="Units">
                <select
                  value={doc.settings.units}
                  onChange={(e) => {
                    const nextUnit = e.target.value as UnitName;
                    onUpdateDocument((prev) => {
                      if (prev.settings.units === nextUnit) return prev;
                      return convertDocumentUnits(prev, nextUnit, {
                        scaleGeometry: false,
                        scaleAnnotationStyles: true,
                        rescaleGridAndSnap: true,
                        settingsPatch: { units: nextUnit },
                      }).document;
                    }, false);
                  }}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  {UNIT_LIST.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.shortLabel})
                    </option>
                  ))}
                </select>
              </PropRow>
              <PropRow label="Linear Fmt">
                <select
                  value={doc.settings.linearUnitFormat || 'Decimal'}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          linearUnitFormat: e.target.value as LinearUnitFormat,
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="Decimal">Decimal</option>
                  <option value="Architectural">Architectural (ft-in)</option>
                  <option value="Engineering">Engineering (ft-dec)</option>
                  <option value="Fractional">Fractional</option>
                  <option value="Scientific">Scientific</option>
                </select>
              </PropRow>
              <PropRow label="Angle Fmt">
                <select
                  value={doc.settings.angularUnitFormat || 'DecimalDegrees'}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          angularUnitFormat: e.target.value as AngularUnitFormat,
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="DecimalDegrees">Decimal Degrees</option>
                  <option value="DegMinSec">Deg / Min / Sec</option>
                  <option value="Grads">Grads (g)</option>
                  <option value="Radians">Radians (r)</option>
                  <option value="Surveyor">Surveyor Bearing</option>
                </select>
              </PropRow>
              <PropRow label="Precision">
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={doc.settings.precision}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          precision: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </PropRow>
              <PropRow label="Dual Units">
                <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(doc.settings.dualUnits)}
                    onChange={(e) =>
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          settings: { ...prev.settings, dualUnits: e.target.checked },
                        }),
                        false
                      )
                    }
                    className="accent-[#38bdf8]"
                  />
                  <span>Metric ↔ Imperial</span>
                </label>
              </PropRow>
              <PropRow label="Grid Step">
                <input
                  type="number"
                  min={0.001}
                  step="any"
                  value={doc.settings.gridSpacing}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          gridSpacing: Math.max(0.001, Number(e.target.value) || 100),
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </PropRow>
              <PropRow label="Snap Step">
                <input
                  type="number"
                  min={0.0005}
                  step="any"
                  value={doc.settings.snapSpacing}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          snapSpacing: Math.max(0.0005, Number(e.target.value) || 50),
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </PropRow>
              <PropRow label="Polar Angle">
                <select
                  value={doc.settings.polarAngle}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: { ...prev.settings, polarAngle: Number(e.target.value) },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                >
                  <option value={15}>15°</option>
                  <option value={30}>30°</option>
                  <option value={45}>45°</option>
                  <option value={90}>90°</option>
                </select>
              </PropRow>
              {onOpenUnits && (
                <button
                  type="button"
                  onClick={onOpenUnits}
                  className="w-full mt-1 py-1.5 px-2 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3c4658] text-[#e2e8f0] text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Compass size={12} />
                  Open Units &amp; Converter (UNITS)
                </button>
              )}
            </div>

            {activeLayout && !activeLayout.isModel && (() => {
              const clampedVpIdx =
                activeLayout.viewports.length > 0
                  ? Math.max(0, Math.min(designVpIdx, activeLayout.viewports.length - 1))
                  : 0;
              const targetVp = activeLayout.viewports[clampedVpIdx] || null;
              return (
              <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="text-[10px] font-semibold text-[#94a3b8] truncate">
                    PAGE &amp; VIEWPORT SETUP ({activeLayout.name})
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {onOpenMultiViewport && (
                      <button
                        type="button"
                        onClick={onOpenMultiViewport}
                        title="Open Multi-Viewport Layout Builder (VPORTS)"
                        className="px-1.5 py-0.5 rounded bg-[#1d2b3b] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#38bdf8]/40 text-[#7dd3fc] text-[10px] font-medium flex items-center gap-0.5 transition-colors"
                      >
                        <LayoutGrid size={10} />
                        Multi-VP
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const dims = PAPER_DIMENSIONS_MM[activeLayout.paperSize];
                        const sw = activeLayout.orientation === 'landscape' ? dims.height : dims.width;
                        const sh = activeLayout.orientation === 'landscape' ? dims.width : dims.height;
                        const bbox = getDocumentBBox(doc.entities, doc.blocks);
                        const mw = bbox ? Math.max(10, bbox.maxX - bbox.minX) : 1000;
                        const mh = bbox ? Math.max(10, bbox.maxY - bbox.minY) : 1000;
                        const w = Math.max(40, Math.round(sw * 0.45));
                        const h = Math.max(40, Math.round(sh * 0.45));
                        const newVp: PaperViewport = {
                          id: `vp_${Date.now().toString(36)}`,
                          name: `Viewport ${activeLayout.viewports.length + 1}`,
                          x: 20 + ((activeLayout.viewports.length * 16) % Math.max(20, sw - w - 30)),
                          y: 20 + ((activeLayout.viewports.length * 16) % Math.max(20, sh - h - 30)),
                          width: w,
                          height: h,
                          modelCenter: bbox
                            ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }
                            : { x: 0, y: 0 },
                          modelScale: Math.min((w * 0.85) / mw, (h * 0.85) / mh),
                          showBorder: true,
                        };
                        const nextIdx = activeLayout.viewports.length;
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            layouts: prev.layouts.map((l) =>
                              l.id === activeLayout.id ? { ...l, viewports: [...l.viewports, newVp] } : l
                            ),
                          }),
                          true
                        );
                        setDesignVpIdx(nextIdx);
                        onSelectViewport?.(newVp.id);
                      }}
                      className="px-1.5 py-0.5 rounded bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[#e2e8f0] text-[10px] font-medium flex items-center gap-0.5 transition-colors"
                    >
                      <Plus size={10} />
                      VP
                    </button>
                  </div>
                </div>
                <PropRow label="Paper Size">
                  <select
                    value={activeLayout.paperSize}
                    onChange={(e) => {
                      const nextSize = e.target.value as PaperSizeName;
                      const dims = PAPER_DIMENSIONS_MM[nextSize];
                      const sw = activeLayout.orientation === 'landscape' ? dims.height : dims.width;
                      const sh = activeLayout.orientation === 'landscape' ? dims.width : dims.height;
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          layouts: prev.layouts.map((l) =>
                            l.id === activeLayout.id
                              ? {
                                  ...l,
                                  paperSize: nextSize,
                                  viewports: l.viewports.map((vp, idx) =>
                                    idx === 0 && l.viewports.length === 1
                                      ? { ...vp, x: 18, y: 18, width: Math.max(80, sw - 36), height: Math.max(60, sh - 56) }
                                      : vp
                                  ),
                                }
                              : l
                          ),
                        }),
                        false
                      );
                    }}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    {(['A4', 'A3', 'A2', 'A1', 'A0'] as PaperSizeName[]).map((ps) => (
                      <option key={ps} value={ps}>
                        ISO {ps}
                      </option>
                    ))}
                  </select>
                </PropRow>
                <PropRow label="Orientation">
                  <select
                    value={activeLayout.orientation}
                    onChange={(e) => {
                      const nextOri = e.target.value as 'landscape' | 'portrait';
                      const dims = PAPER_DIMENSIONS_MM[activeLayout.paperSize];
                      const sw = nextOri === 'landscape' ? dims.height : dims.width;
                      const sh = nextOri === 'landscape' ? dims.width : dims.height;
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          layouts: prev.layouts.map((l) =>
                            l.id === activeLayout.id
                              ? {
                                  ...l,
                                  orientation: nextOri,
                                  viewports: l.viewports.map((vp, idx) =>
                                    idx === 0 && l.viewports.length === 1
                                      ? { ...vp, x: 18, y: 18, width: Math.max(80, sw - 36), height: Math.max(60, sh - 56) }
                                      : vp
                                  ),
                                }
                              : l
                          ),
                        }),
                        false
                      );
                    }}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </PropRow>
                <PropRow label="Title Block">
                  <label className="flex items-center gap-1.5 text-[11px] text-[#e2e8f0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeLayout.showTitleBlock !== false}
                      onChange={(e) =>
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            layouts: prev.layouts.map((l) =>
                              l.id === activeLayout.id ? { ...l, showTitleBlock: e.target.checked } : l
                            ),
                          }),
                          false
                        )
                      }
                      className="accent-[#38bdf8]"
                    />
                    <span>Show AutoCAD Title Block</span>
                  </label>
                </PropRow>
                {activeLayout.viewports.length > 0 && targetVp && (
                  <>
                    <PropRow label="Viewport">
                      <div className="flex items-center gap-1">
                        <select
                          value={clampedVpIdx}
                          onChange={(e) => {
                            const idx = Number(e.target.value);
                            setDesignVpIdx(idx);
                            const picked = activeLayout.viewports[idx];
                            if (picked) onSelectViewport?.(picked.id);
                          }}
                          className="flex-1 min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                        >
                          {activeLayout.viewports.map((vp, idx) => (
                            <option key={vp.id} value={idx}>
                              {vp.name || `Viewport ${idx + 1}`}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateDocument(
                              (prev) => ({
                                ...prev,
                                layouts: prev.layouts.map((l) =>
                                  l.id === activeLayout.id
                                    ? { ...l, viewports: l.viewports.filter((v) => v.id !== targetVp.id) }
                                    : l
                                ),
                              }),
                              true
                            );
                            setDesignVpIdx(0);
                            if (selectedViewportId === targetVp.id) onSelectViewport?.(null);
                          }}
                          title="Delete Viewport"
                          className="p-1 rounded bg-[#2a2225] hover:bg-[#ef4444]/25 text-[#f87171] border border-[#3c2d31] shrink-0"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </PropRow>
                    <PropRow label="VP Scale">
                      <ViewportScaleDropdown
                        viewport={targetVp}
                        scaleOptions={viewportScaleOptions}
                        locked={Boolean(targetVp.locked)}
                        compact
                        onApplyScale={(nextScale, nextAnnoRatio) => {
                          const ratio =
                            nextAnnoRatio ?? Math.max(0.01, Math.round((1 / Math.max(1e-6, nextScale)) * 100) / 100);
                          onUpdateDocument(
                            (prev) => ({
                              ...prev,
                              layouts: prev.layouts.map((l) =>
                                l.id === activeLayout.id
                                  ? {
                                      ...l,
                                      titleBlock: {
                                        ...l.titleBlock,
                                        scaleLabel: formatViewportScaleLabel(nextScale),
                                      },
                                      viewports: l.viewports.map((vp) =>
                                        vp.id === targetVp.id
                                          ? { ...vp, modelScale: nextScale, annoScaleRatio: ratio }
                                          : vp
                                      ),
                                    }
                                  : l
                              ),
                            }),
                            false
                          );
                        }}
                        onFitExtents={() => fitViewportToModelExtents(activeLayout.id, targetVp)}
                        onOpenConfigDialog={() => setScaleConfigVpId(targetVp.id)}
                      />
                    </PropRow>
                    <PropRow label="VP Style">
                      <select
                        value={targetVp.visualStyle || '2d_wireframe'}
                        onChange={(e) =>
                          updateViewportById(activeLayout.id, targetVp.id, {
                            visualStyle: e.target.value as VisualStyleId,
                          })
                        }
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        <option value="2d_wireframe">2D Wireframe</option>
                        <option value="shaded_fills">Shaded Fills</option>
                        <option value="technical_blueprint">Technical Blueprint</option>
                        <option value="monochrome_cad">Monochrome CAD</option>
                        <option value="xray">X-Ray Translucent</option>
                        <option value="high_contrast">High Contrast</option>
                      </select>
                    </PropRow>
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
                      <label className="flex items-center gap-1 text-[#cbd5e1] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(targetVp.locked)}
                          onChange={(e) =>
                            updateViewportById(activeLayout.id, targetVp.id, { locked: e.target.checked })
                          }
                          className="accent-[#38bdf8]"
                        />
                        Lock Display
                      </label>
                      <button
                        type="button"
                        disabled={Boolean(targetVp.locked)}
                        onClick={() => fitViewportToModelExtents(activeLayout.id, targetVp)}
                        className="px-2 py-0.5 rounded bg-[#252c38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3c4658] text-[#e2e8f0] font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none"
                      >
                        Fit Model
                      </button>
                    </div>
                  </>
                )}
              </div>
              );
            })()}

            {activeLayout && (
              <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                <div className="text-[10px] font-semibold text-[#94a3b8]">
                  TITLE BLOCK ({activeLayout.name})
                </div>
                {(
                  [
                    ['projectTitle', 'Project'],
                    ['drawingTitle', 'Title'],
                    ['drawingNo', 'Dwg No.'],
                    ['revision', 'Revision'],
                    ['scaleLabel', 'Scale'],
                    ['drawnBy', 'Drawn By'],
                  ] as const
                ).map(([key, label]) => (
                  <PropRow key={key} label={label}>
                    <input
                      type="text"
                      value={activeLayout.titleBlock[key]}
                      onChange={(e) =>
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            layouts: prev.layouts.map((l) =>
                              l.id === activeLayout.id
                                ? { ...l, titleBlock: { ...l.titleBlock, [key]: e.target.value } }
                                : l
                            ),
                          }),
                          false
                        )
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                    />
                  </PropRow>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'explorer' && (
          <div className="space-y-2">
            {allSolids.length > 0 && (
              <div className="bg-[#161b24] border border-[#38bdf8]/40 rounded p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#38bdf8]">
                    3D Solids ({allSolids.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => onRequestView3dPreset?.('sw_iso')}
                    className="text-[10px] text-[#cbd5e1] hover:text-white underline"
                  >
                    Focus 3D
                  </button>
                </div>
                <div className="space-y-1 max-h-[140px] overflow-y-auto cad-scroll">
                  {allSolids.map((s) => {
                    const isSel = selectedSolidIds.has(s.id);
                    return (
                      <div
                        key={s.id}
                        onClick={(ev) => {
                          if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
                            const next = new Set(selectedSolidIds);
                            if (next.has(s.id)) next.delete(s.id);
                            else next.add(s.id);
                            onSelectSolidIds?.(next);
                          } else {
                            onSelectSolidIds?.(new Set([s.id]));
                          }
                        }}
                        className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded border text-[10.5px] cursor-pointer ${
                          isSel
                            ? 'bg-[#253244] border-[#38bdf8] text-white'
                            : 'bg-[#1b1f27] border-[#2c3340] text-slate-300 hover:border-[#434c5e]'
                        }`}
                      >
                        <span className="truncate flex-1">{s.name}</span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            onUpdateDocument(
                              (prev) => ({
                                ...prev,
                                solids3d: (prev.solids3d || []).map((item) =>
                                  item.id === s.id
                                    ? { ...item, visible: item.visible === false }
                                    : item
                                ),
                              }),
                              false
                            );
                          }}
                          title={s.visible === false ? 'Show Solid' : 'Hide Solid'}
                          className="p-0.5 text-slate-400 hover:text-white"
                        >
                          {s.visible === false ? <EyeOff size={11} /> : <Eye size={11} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="relative">
              <Search size={12} className="absolute left-2 top-2 text-[#64748b]" />
              <input
                type="text"
                value={explorerFilter}
                onChange={(e) => setExplorerFilter(e.target.value)}
                placeholder="Filter by ID, layer, or text..."
                className="w-full bg-[#15181e] border border-[#343b48] rounded pl-6 pr-2 py-1 text-xs text-white placeholder-[#64748b]"
              />
            </div>

            <div className="flex items-center gap-1">
              <select
                value={explorerTypeFilter}
                onChange={(e) => setExplorerTypeFilter(e.target.value)}
                className="flex-1 bg-[#15181e] border border-[#343b48] rounded px-1.5 py-1 text-xs text-white"
              >
                <option value="ALL">All 2D Types ({doc.entities.length})</option>
                {Array.from(new Set(doc.entities.map((e) => e.type))).map((t) => (
                  <option key={t} value={t}>
                    {t.toUpperCase()} ({doc.entities.filter((e) => e.type === t).length})
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  const matching = doc.entities.filter(
                    (e) => explorerTypeFilter === 'ALL' || e.type === explorerTypeFilter
                  );
                  onSelectIds(new Set(matching.map((e) => e.id)));
                }}
                title="Select All Matching"
                className="px-2 py-1 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3e4756] rounded text-[11px] font-medium"
              >
                Select All
              </button>
            </div>

            <div className="space-y-1 max-h-[420px] overflow-y-auto cad-scroll">
              {doc.entities
                .filter((e) => explorerTypeFilter === 'ALL' || e.type === explorerTypeFilter)
                .filter((e) => {
                  if (!explorerFilter.trim()) return true;
                  const q = explorerFilter.toLowerCase();
                  const layerName = doc.layers.find((l) => l.id === e.layerId)?.name || '';
                  const txt = 'text' in e ? e.text : 'blockName' in e ? e.blockName : '';
                  return (
                    e.type.toLowerCase().includes(q) ||
                    e.id.toLowerCase().includes(q) ||
                    layerName.toLowerCase().includes(q) ||
                    txt.toLowerCase().includes(q)
                  );
                })
                .slice(0, 120)
                .map((ent) => {
                  const layer = doc.layers.find((l) => l.id === ent.layerId);
                  const isSel = selectedIds.has(ent.id);
                  return (
                    <div
                      key={ent.id}
                      onClick={(ev) => {
                        if (ev.shiftKey || ev.ctrlKey || ev.metaKey || multiSelectMode) {
                          const next = new Set(selectedIds);
                          if (next.has(ent.id)) next.delete(ent.id);
                          else next.add(ent.id);
                          onSelectIds(next);
                        } else {
                          onSelectIds(new Set([ent.id]));
                        }
                      }}
                      className={`flex items-center justify-between gap-1 px-2 py-1 rounded border cursor-pointer ${
                        isSel
                          ? 'bg-[#2a3342] border-[#38bdf8]'
                          : 'bg-[#1b1f27] border-[#2c3340] hover:border-[#434c5e]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            const next = new Set(selectedIds);
                            if (next.has(ent.id)) next.delete(ent.id);
                            else next.add(ent.id);
                            onSelectIds(next);
                          }}
                          title="Toggle in selection"
                          className="text-[#94a3b8] hover:text-[#38bdf8] shrink-0"
                        >
                          {isSel ? (
                            <CheckSquare size={12} className="text-[#38bdf8]" />
                          ) : (
                            <Square size={12} />
                          )}
                        </button>
                        <span
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{ backgroundColor: layer?.color || '#fff' }}
                        />
                        <span className="font-medium text-[#e2e8f0] uppercase text-[10px]">
                          {ent.type}
                        </span>
                        <span className="text-[10px] text-[#94a3b8] truncate">
                          {'text' in ent
                            ? ent.text
                            : 'blockName' in ent
                              ? ent.blockName
                              : layer?.name}
                        </span>
                      </div>
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onSelectIds(new Set([ent.id]));
                          onZoomToEntity(ent);
                        }}
                        title="Zoom to Entity"
                        className="p-0.5 text-[#94a3b8] hover:text-[#38bdf8]"
                      >
                        <Crosshair size={12} />
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {activeTab === 'civil3d' && (
          <div className="space-y-2.5">
            {/* Prospector / Settings Toolspace Switcher */}
            <div className="grid grid-cols-2 gap-1 bg-[#161a21] p-1 rounded border border-[#2f3643]">
              <button
                type="button"
                onClick={() => setToolspaceMode('prospector')}
                className={`py-1 rounded text-[11px] font-medium transition-colors ${
                  toolspaceMode === 'prospector'
                    ? 'bg-[#2a3342] text-[#38bdf8] border border-[#38bdf8]/50'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Prospector
              </button>
              <button
                type="button"
                onClick={() => setToolspaceMode('settings')}
                className={`py-1 rounded text-[11px] font-medium transition-colors ${
                  toolspaceMode === 'settings'
                    ? 'bg-[#2a3342] text-[#38bdf8] border border-[#38bdf8]/50'
                    : 'text-[#94a3b8] hover:text-white'
                }`}
              >
                Settings
              </button>
            </div>

            {toolspaceMode === 'prospector' ? (
              <div className="space-y-2">
                {cogoPointsList.length === 0 && civilAlignmentsList.length === 0 && (
                  <div className="bg-[#161d29] border border-emerald-500/45 rounded p-2.5 space-y-2">
                    <div className="text-[11px] text-slate-200 leading-snug">
                      Build a 3D TIN terrain surface, swept railway embankment corridor, COGO stakes, and bridge piers in one click.
                    </div>
                    <button
                      type="button"
                      onClick={() => onRunCommand?.('SAMPLE_WORLD3D')}
                      className="w-full py-1.5 px-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium"
                    >
                      Load Sample Civil 3D Corridor &amp; Terrain
                    </button>
                  </div>
                )}

                {/* Surfaces Node */}
                <div className="bg-[#171b23] border border-[#2f3745] rounded p-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-400 text-[11px]">
                      Surfaces (EG-TIN)
                    </span>
                    <button
                      type="button"
                      onClick={() => patchCivil3dSettings({ showTerrainSurface: !civilCfg.showTerrainSurface })}
                      className={`px-1.5 py-0.5 rounded text-[10px] border ${
                        civilCfg.showTerrainSurface
                          ? 'bg-emerald-700/50 border-emerald-500 text-white'
                          : 'bg-[#12161d] border-[#334155] text-[#94a3b8]'
                      }`}
                    >
                      {civilCfg.showTerrainSurface ? 'Visible' : 'Hidden'}
                    </button>
                  </div>

                  <PropRow label="Style">
                    <select
                      value={civilCfg.surfaceStyle}
                      onChange={(e) =>
                        patchCivil3dSettings({
                          surfaceStyle: e.target.value as typeof civilCfg.surfaceStyle,
                        })
                      }
                      className="w-full bg-[#12161d] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                    >
                      <option value="shaded_contours">Shaded + Contours</option>
                      <option value="triangles">TIN Triangles</option>
                      <option value="slope_analysis">Slope Analysis</option>
                      <option value="cut_fill">Cut / Fill Zones</option>
                    </select>
                  </PropRow>

                  <PropRow label={`Exaggerate (${civilCfg.verticalExaggeration.toFixed(1)}×)`}>
                    <input
                      type="range"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={civilCfg.verticalExaggeration}
                      onChange={(e) =>
                        patchCivil3dSettings({ verticalExaggeration: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-400"
                    />
                  </PropRow>

                  <PropRow label="Contours">
                    <select
                      value={civilCfg.contourInterval}
                      onChange={(e) =>
                        patchCivil3dSettings({ contourInterval: Number(e.target.value) })
                      }
                      className="w-full bg-[#12161d] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                    >
                      <option value={0.5}>0.5</option>
                      <option value={1}>1.0</option>
                      <option value={2}>2.0</option>
                      <option value={5}>5.0</option>
                    </select>
                  </PropRow>

                  {terrainStats ? (
                    <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[#28303e] text-[10px] text-[#cbd5e1] tabular-nums">
                      <div>TIN Triangles: <strong className="text-white">{terrainStats.triangleCount}</strong></div>
                      <div>COGO Pts: <strong className="text-white">{terrainStats.pointCount}</strong></div>
                      <div>Min Elev: <strong className="text-sky-300">{terrainStats.minElev.toFixed(2)}</strong></div>
                      <div>Max Elev: <strong className="text-amber-300">{terrainStats.maxElev.toFixed(2)}</strong></div>
                    </div>
                  ) : (
                    <div className="text-[10px] text-[#94a3b8]">Need ≥ 3 COGO survey points to triangulate TIN surface.</div>
                  )}
                </div>

                {/* Point Groups Node */}
                <div className="bg-[#171b23] border border-[#2f3745] rounded p-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sky-300 text-[11px]">
                      Point Groups ({cogoPointsList.length})
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => patchCivil3dSettings({ showCogoStakes3d: !civilCfg.showCogoStakes3d })}
                        className={`px-1.5 py-0.5 rounded text-[10px] border ${
                          civilCfg.showCogoStakes3d
                            ? 'bg-sky-700/50 border-sky-500 text-white'
                            : 'bg-[#12161d] border-[#334155] text-[#94a3b8]'
                        }`}
                      >
                        3D Stakes
                      </button>
                      <button
                        type="button"
                        onClick={() => onRunCommand?.('COGOIMPORT')}
                        className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[10px] text-white"
                      >
                        Import
                      </button>
                    </div>
                  </div>
                </div>

                {/* Alignments & Corridors Node */}
                <div className="bg-[#171b23] border border-[#2f3745] rounded p-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-300 text-[11px]">
                      Alignments &amp; Corridors ({civilAlignmentsList.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => patchCivil3dSettings({ showCorridor3d: !civilCfg.showCorridor3d })}
                      className={`px-1.5 py-0.5 rounded text-[10px] border ${
                        civilCfg.showCorridor3d
                          ? 'bg-amber-700/50 border-amber-500 text-white'
                          : 'bg-[#12161d] border-[#334155] text-[#94a3b4]'
                      }`}
                    >
                      {civilCfg.showCorridor3d ? '3D Mesh ON' : '3D Mesh OFF'}
                    </button>
                  </div>
                  {civilAlignmentsList.map((al, idx) => (
                    <div
                      key={al.id}
                      onClick={() => {
                        setSelectedAlignmentIdx(idx);
                        onRequestView3dPreset?.('sw_iso');
                      }}
                      className={`flex items-center justify-between px-2 py-1 rounded border cursor-pointer text-[10.5px] ${
                        idx === selectedAlignmentIdx
                          ? 'bg-[#242e3e] border-[#38bdf8] text-white'
                          : 'bg-[#12161d] border-[#29313f] text-slate-300 hover:border-[#414c61]'
                      }`}
                    >
                      <span className="truncate font-medium">{al.name}</span>
                      <span className="text-[10px] text-[#94a3b8] tabular-nums">
                        {al.designSpeedKmh} km/h · {al.pis.length} PIs
                      </span>
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onRunCommand?.('CIVILALIGNMENT')}
                      className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[10.5px]"
                    >
                      + Alignment
                    </button>
                    <button
                      type="button"
                      onClick={() => onRunCommand?.('CIVILPROFILE')}
                      className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[10.5px]"
                    >
                      Profile / Cut-Fill
                    </button>
                  </div>
                </div>

                {/* 3D Structures */}
                <div className="bg-[#171b23] border border-[#2f3745] rounded p-2 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200 text-[11px]">
                      3D Civil Structures ({allSolids.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onRunCommand?.('BOX')}
                      className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[10px]"
                    >
                      + Pier Box
                    </button>
                  </div>
                  {allSolids.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      onClick={() => {
                        onSelectSolidIds?.(new Set([s.id]));
                        onChangeTab('properties');
                      }}
                      className="flex items-center justify-between px-1.5 py-1 rounded bg-[#12161d] border border-[#29313f] hover:border-[#38bdf8] cursor-pointer text-[10.5px]"
                    >
                      <span className="truncate">{s.name}</span>
                      <span className="text-[9.5px] text-[#94a3b8]">Inspect</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-[#171b23] border border-[#2f3745] rounded p-2.5 space-y-2">
                <div className="text-[11px] font-semibold text-[#38bdf8]">
                  Corridor Assembly &amp; Survey Settings
                </div>
                <PropRow label="Corridor Width">
                  <NumInput
                    value={civilCfg.corridorWidth}
                    onCommit={(v) => patchCivil3dSettings({ corridorWidth: Math.max(2, v) }, true)}
                  />
                </PropRow>
                <PropRow label="Roadbed Depth">
                  <NumInput
                    value={civilCfg.roadbedDepth}
                    onCommit={(v) => patchCivil3dSettings({ roadbedDepth: Math.max(0.3, v) }, true)}
                  />
                </PropRow>
                <PropRow label="Cut Slope (H:1)">
                  <NumInput
                    value={civilCfg.cutSlopeRatio}
                    onCommit={(v) => patchCivil3dSettings({ cutSlopeRatio: Math.max(0.25, v) }, true)}
                  />
                </PropRow>
                <PropRow label="Fill Slope (H:1)">
                  <NumInput
                    value={civilCfg.fillSlopeRatio}
                    onCommit={(v) => patchCivil3dSettings({ fillSlopeRatio: Math.max(0.25, v) }, true)}
                  />
                </PropRow>
                <PropRow label="Datum Elev">
                  <NumInput
                    value={civilCfg.designDatumElev}
                    onCommit={(v) => patchCivil3dSettings({ designDatumElev: v }, true)}
                  />
                </PropRow>
                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#29313f]">
                  <button
                    type="button"
                    onClick={() => onRunCommand?.('GEOGRAPHICLOCATION')}
                    className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[10.5px]"
                  >
                    CRS / Geolocation
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenUnits?.()}
                    className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#364154] text-[10.5px]"
                  >
                    Survey Units
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
        </>
      )}
      <ViewportScaleConfigModal
        open={Boolean(scaleConfigVpId)}
        viewport={
          scaleConfigVpId && activeLayout
            ? activeLayout.viewports.find((v) => v.id === scaleConfigVpId) || null
            : null
        }
        scaleList={viewportScaleOptions}
        onUpdateScaleList={(nextList) =>
          onUpdateDocument(
            (prev) => ({
              ...prev,
              viewportScaleList: nextList,
            }),
            true
          )
        }
        onApplyScaleToViewport={(vpId, modelScale, annoRatio) => {
          if (!activeLayout) return;
          updateViewportById(activeLayout.id, vpId, {
            modelScale,
            ...(annoRatio !== undefined ? { annoScaleRatio: annoRatio } : {}),
          });
        }}
        onToggleViewportLock={(vpId) => {
          if (!activeLayout) return;
          const target = activeLayout.viewports.find((v) => v.id === vpId);
          if (!target) return;
          updateViewportById(activeLayout.id, vpId, { locked: !target.locked });
        }}
        onClose={() => setScaleConfigVpId(null)}
      />
    </div>
  );
};

const PropRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[78px_1fr] items-center gap-1.5">
    <span className="text-[11px] text-[#94a3b8] truncate">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
);

const NumInput: React.FC<{
  value: number;
  precision?: number;
  onCommit: (val: number) => void;
}> = ({ value, precision = 2, onCommit }) => {
  const formatted = Number(value.toFixed(precision)).toString();
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(formatted);

  useEffect(() => {
    if (!focused) {
      setDraft(formatted);
    }
  }, [formatted, focused]);

  return (
    <input
      type="text"
      inputMode="decimal"
      value={focused ? draft : formatted}
      onFocus={(e) => {
        setFocused(true);
        setDraft(formatted);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        const v = parseFloat(next);
        if (Number.isFinite(v) && !next.endsWith('.') && next !== '-' && next !== '+') {
          onCommit(v);
        }
      }}
      onBlur={() => {
        const v = parseFloat(draft);
        if (Number.isFinite(v)) {
          onCommit(v);
        }
        setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums font-mono-cad"
    />
  );
};

const GeometryInspector: React.FC<{
  entity: CadEntity;
  blocks: DrawingDocument['blocks'];
  dimStyles: DimensionStyle[];
  textStyles: TextStyle[];
  mleaderStyles: MLeaderStyle[];
  units: UnitName;
  precision: number;
  settings: DraftingSettings;
  onOpenDimStyle?: () => void;
  onOpenSystemModal?: RightPanelsProps['onOpenSystemModal'];
  onRunCommand?: RightPanelsProps['onRunCommand'];
  onEditLeader?: RightPanelsProps['onEditLeader'];
  onChange: (next: CadEntity) => void;
}> = ({ entity, blocks, dimStyles, textStyles, mleaderStyles, units, precision, settings, onOpenDimStyle, onOpenSystemModal, onRunCommand, onEditLeader, onChange }) => {
  const [vertexIdx, setVertexIdx] = useState(0);
  const summary = getEntityGeometricSummary(entity, blocks);

  const editPointsEntity =
    entity.type === 'polyline' || entity.type === 'mline' || entity.type === 'spline'
      ? entity
      : null;
  const editPoints: Point2D[] = editPointsEntity
    ? editPointsEntity.type === 'spline'
      ? editPointsEntity.controlPoints
      : editPointsEntity.points
    : [];
  const clampedVertexIdx = editPointsEntity
    ? Math.max(0, Math.min(vertexIdx, Math.max(0, editPoints.length - 1)))
    : 0;
  const activePt = editPoints[clampedVertexIdx];
  const updateEditVertex = (updater: (pt: Point2D) => Point2D) => {
    if (!editPointsEntity) return;
    const nextPts = editPoints.map((pt, i) => (i === clampedVertexIdx ? updater(pt) : pt));
    if (editPointsEntity.type === 'spline') {
      onChange({ ...editPointsEntity, controlPoints: nextPts });
    } else {
      onChange({ ...editPointsEntity, points: nextPts });
    }
  };

  return (
    <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
      <div className="text-[10px] font-semibold text-[#94a3b8]">GEOMETRY &amp; COORDINATES</div>

      {entity.type === 'line' && (
        <>
          <PropRow label="Start X">
            <NumInput
              value={entity.p1.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, p1: { ...entity.p1, x } })}
            />
          </PropRow>
          <PropRow label="Start Y">
            <NumInput
              value={entity.p1.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, p1: { ...entity.p1, y } })}
            />
          </PropRow>
          <PropRow label="End X">
            <NumInput
              value={entity.p2.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, p2: { ...entity.p2, x } })}
            />
          </PropRow>
          <PropRow label="End Y">
            <NumInput
              value={entity.p2.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, p2: { ...entity.p2, y } })}
            />
          </PropRow>
          <PropRow label="Length">
            <NumInput
              value={dist(entity.p1, entity.p2)}
              precision={precision}
              onCommit={(len) => {
                const rad = Math.atan2(entity.p2.y - entity.p1.y, entity.p2.x - entity.p1.x);
                onChange({ ...entity, p2: polarPoint(entity.p1, Math.max(0.01, len), rad) });
              }}
            />
          </PropRow>
          <PropRow label="Angle (°)">
            <NumInput
              value={summary.angleDeg ?? 0}
              precision={1}
              onCommit={(deg) => {
                const len = Math.max(0.01, dist(entity.p1, entity.p2));
                onChange({ ...entity, p2: polarPoint(entity.p1, len, degToRad(deg)) });
              }}
            />
          </PropRow>
          <PropRow label="ΔX / ΔY">
            <span className="text-[#cbd5e1] font-mono-cad tabular-nums text-[10px]">
              {(entity.p2.x - entity.p1.x).toFixed(precision)}, {(entity.p2.y - entity.p1.y).toFixed(precision)}
            </span>
          </PropRow>
        </>
      )}

      {editPointsEntity && activePt && (
        <>
          <PropRow label={editPointsEntity.type === 'spline' ? 'Ctrl Points' : 'Vertices'}>
            <span className="text-white font-mono-cad tabular-nums">
              {editPoints.length}
            </span>
          </PropRow>
          <PropRow label="Closed">
            <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
              <input
                type="checkbox"
                checked={editPointsEntity.closed}
                onChange={(e) =>
                  onChange({ ...editPointsEntity, closed: e.target.checked })
                }
                className="accent-[#38bdf8]"
              />
              {editPointsEntity.closed ? 'Closed Loop' : 'Open'}
            </label>
          </PropRow>
          {editPointsEntity.type === 'polyline' && editPointsEntity.closed && (
            <PropRow label="Mask / Fill">
              <div className="flex items-center gap-2 text-[11px] text-[#cbd5e1]">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editPointsEntity.wipeout)}
                    onChange={(e) =>
                      onChange({ ...editPointsEntity, wipeout: e.target.checked })
                    }
                    className="accent-[#38bdf8]"
                  />
                  Wipeout
                </label>
                {editPointsEntity.isRevCloud && (
                  <span className="text-[10px] text-[#38bdf8]">RevCloud</span>
                )}
              </div>
            </PropRow>
          )}
          {editPointsEntity.type === 'mline' && (
            <PropRow label="Wall Width">
              <NumInput
                value={editPointsEntity.offset}
                precision={precision}
                onCommit={(offset) =>
                  onChange({ ...editPointsEntity, offset: Math.max(1, offset) })
                }
              />
            </PropRow>
          )}
          <PropRow label={editPointsEntity.type === 'spline' ? 'Control #' : 'Vertex #'}>
            <select
              value={clampedVertexIdx}
              onChange={(e) => setVertexIdx(Number(e.target.value))}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
            >
              {editPoints.map((_, idx) => (
                <option key={idx} value={idx}>
                  {editPointsEntity.type === 'spline' ? `Control ${idx + 1}` : `Vertex ${idx + 1}`}
                </option>
              ))}
            </select>
          </PropRow>
          <PropRow label={editPointsEntity.type === 'spline' ? 'Ctrl X' : 'Vertex X'}>
            <NumInput
              value={activePt.x}
              precision={precision}
              onCommit={(x) => updateEditVertex((pt) => ({ ...pt, x }))}
            />
          </PropRow>
          <PropRow label={editPointsEntity.type === 'spline' ? 'Ctrl Y' : 'Vertex Y'}>
            <NumInput
              value={activePt.y}
              precision={precision}
              onCommit={(y) => updateEditVertex((pt) => ({ ...pt, y }))}
            />
          </PropRow>
        </>
      )}

      {(entity.type === 'xline' || entity.type === 'ray') && (
        <>
          <PropRow label="Origin X">
            <NumInput
              value={entity.origin.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, origin: { ...entity.origin, x } })}
            />
          </PropRow>
          <PropRow label="Origin Y">
            <NumInput
              value={entity.origin.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, origin: { ...entity.origin, y } })}
            />
          </PropRow>
          <PropRow label="Dir Angle (°)">
            <NumInput
              value={summary.angleDeg ?? 0}
              precision={1}
              onCommit={(deg) => {
                const rad = degToRad(deg);
                onChange({
                  ...entity,
                  direction: { x: Math.cos(rad), y: Math.sin(rad) },
                });
              }}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'table' && (
        <>
          <PropRow label="Insert X / Y">
            <div className="grid grid-cols-2 gap-1">
              <NumInput
                value={entity.position.x}
                precision={precision}
                onCommit={(x) => onChange({ ...entity, position: { ...entity.position, x } })}
              />
              <NumInput
                value={entity.position.y}
                precision={precision}
                onCommit={(y) => onChange({ ...entity, position: { ...entity.position, y } })}
              />
            </div>
          </PropRow>
          <PropRow label="Rows / Cols">
            <div className="grid grid-cols-2 gap-1">
              <NumInput
                value={entity.rows}
                precision={0}
                onCommit={(rVal) => {
                  const nextRows = Math.max(1, Math.min(30, Math.round(rVal)));
                  const defaultRh = entity.rowHeights[entity.rowHeights.length - 1] || 120;
                  const nextRh = Array.from({ length: nextRows }, (_, r) => entity.rowHeights[r] ?? defaultRh);
                  const nextCells = Array.from({ length: nextRows }, (_, r) =>
                    Array.from({ length: entity.cols }, (_, c) => entity.cells[r]?.[c] ?? '')
                  );
                  onChange({ ...entity, rows: nextRows, rowHeights: nextRh, cells: nextCells });
                }}
              />
              <NumInput
                value={entity.cols}
                precision={0}
                onCommit={(cVal) => {
                  const nextCols = Math.max(1, Math.min(16, Math.round(cVal)));
                  const defaultCw = entity.colWidths[entity.colWidths.length - 1] || 360;
                  const nextCw = Array.from({ length: nextCols }, (_, c) => entity.colWidths[c] ?? defaultCw);
                  const nextCells = entity.cells.map((row, r) =>
                    Array.from({ length: nextCols }, (_, c) => row[c] ?? (r === 0 ? `COL ${c + 1}` : ''))
                  );
                  onChange({ ...entity, cols: nextCols, colWidths: nextCw, cells: nextCells });
                }}
              />
            </div>
          </PropRow>
          <PropRow label="ColW / RowH">
            <div className="grid grid-cols-2 gap-1">
              <NumInput
                value={entity.colWidths[0] || 360}
                precision={precision}
                onCommit={(w) =>
                  onChange({
                    ...entity,
                    colWidths: Array.from({ length: entity.cols }, () => Math.max(20, w)),
                  })
                }
              />
              <NumInput
                value={entity.rowHeights[0] || 120}
                precision={precision}
                onCommit={(h) =>
                  onChange({
                    ...entity,
                    rowHeights: Array.from({ length: entity.rows }, () => Math.max(10, h)),
                  })
                }
              />
            </div>
          </PropRow>
          <PropRow label="TextH / Rot°">
            <div className="grid grid-cols-2 gap-1">
              <NumInput
                value={entity.textHeight}
                precision={precision}
                onCommit={(th) => onChange({ ...entity, textHeight: Math.max(2, th) })}
              />
              <NumInput
                value={entity.rotation ?? 0}
                precision={1}
                onCommit={(rot) => onChange({ ...entity, rotation: rot })}
              />
            </div>
          </PropRow>
          <PropRow label="Header Row">
            <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(entity.headerRow)}
                onChange={(e) => onChange({ ...entity, headerRow: e.target.checked })}
                className="accent-[#38bdf8]"
              />
              Shade Row 1 as Header
            </label>
          </PropRow>
          <div className="pt-1 border-t border-[#2c3340] space-y-1">
            <div className="text-[10px] font-semibold text-[#94a3b8]">TABLE CELLS</div>
            <div className="max-h-40 overflow-auto space-y-1 pr-0.5">
              {entity.cells.map((row, r) => (
                <div
                  key={`tbl_r_${r}`}
                  className="grid gap-1"
                  style={{ gridTemplateColumns: `repeat(${Math.max(1, entity.cols)}, minmax(44px, 1fr))` }}
                >
                  {row.map((val, c) => (
                    <input
                      key={`tbl_${r}_${c}`}
                      type="text"
                      value={val}
                      onChange={(e) => {
                        const nextCells = entity.cells.map((rr, ri) =>
                          ri === r ? rr.map((cc, ci) => (ci === c ? e.target.value : cc)) : rr
                        );
                        onChange({ ...entity, cells: nextCells });
                      }}
                      className={`bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-[10px] text-white min-w-0 ${
                        entity.headerRow && r === 0 ? 'font-semibold text-[#7dd3fc]' : ''
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {entity.type === 'point' && (
        <>
          <PropRow label="Pos X">
            <NumInput
              value={entity.position.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, position: { ...entity.position, x } })}
            />
          </PropRow>
          <PropRow label="Pos Y">
            <NumInput
              value={entity.position.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, position: { ...entity.position, y } })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'circle' && (
        <>
          <PropRow label="Center X">
            <NumInput
              value={entity.center.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, center: { ...entity.center, x } })}
            />
          </PropRow>
          <PropRow label="Center Y">
            <NumInput
              value={entity.center.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, center: { ...entity.center, y } })}
            />
          </PropRow>
          <PropRow label="Radius">
            <NumInput
              value={entity.radius}
              precision={precision}
              onCommit={(r) => onChange({ ...entity, radius: Math.max(0.1, r) })}
            />
          </PropRow>
          <PropRow label="Diameter">
            <NumInput
              value={entity.radius * 2}
              precision={precision}
              onCommit={(d) => onChange({ ...entity, radius: Math.max(0.05, d / 2) })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'arc' && (
        <>
          <PropRow label="Center X">
            <NumInput
              value={entity.center.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, center: { ...entity.center, x } })}
            />
          </PropRow>
          <PropRow label="Center Y">
            <NumInput
              value={entity.center.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, center: { ...entity.center, y } })}
            />
          </PropRow>
          <PropRow label="Radius">
            <NumInput
              value={entity.radius}
              precision={precision}
              onCommit={(r) => onChange({ ...entity, radius: Math.max(0.1, r) })}
            />
          </PropRow>
          <PropRow label="Start Ang (°)">
            <NumInput
              value={radToDeg(entity.startAngle)}
              precision={1}
              onCommit={(d) => onChange({ ...entity, startAngle: degToRad(d) })}
            />
          </PropRow>
          <PropRow label="End Ang (°)">
            <NumInput
              value={radToDeg(entity.endAngle)}
              precision={1}
              onCommit={(d) => onChange({ ...entity, endAngle: degToRad(d) })}
            />
          </PropRow>
          <PropRow label="Sweep (°)">
            <span className="text-[#facc15] font-mono-cad tabular-nums text-[11px]">
              {(summary.angleDeg ?? 0).toFixed(1)}°
            </span>
          </PropRow>
        </>
      )}

      {entity.type === 'rect' && (
        <>
          <PropRow label="Origin X">
            <NumInput
              value={Math.min(entity.p1.x, entity.p2.x)}
              precision={precision}
              onCommit={(x) => {
                const w = Math.abs(entity.p2.x - entity.p1.x);
                onChange({ ...entity, p1: { ...entity.p1, x }, p2: { ...entity.p2, x: x + w } });
              }}
            />
          </PropRow>
          <PropRow label="Origin Y">
            <NumInput
              value={Math.min(entity.p1.y, entity.p2.y)}
              precision={precision}
              onCommit={(y) => {
                const h = Math.abs(entity.p2.y - entity.p1.y);
                onChange({ ...entity, p1: { ...entity.p1, y }, p2: { ...entity.p2, y: y + h } });
              }}
            />
          </PropRow>
          <PropRow label="Width">
            <NumInput
              value={Math.abs(entity.p2.x - entity.p1.x)}
              precision={precision}
              onCommit={(w) => {
                const x0 = Math.min(entity.p1.x, entity.p2.x);
                onChange({
                  ...entity,
                  p1: { ...entity.p1, x: x0 },
                  p2: { ...entity.p2, x: x0 + Math.max(0.1, w) },
                });
              }}
            />
          </PropRow>
          <PropRow label="Height">
            <NumInput
              value={Math.abs(entity.p2.y - entity.p1.y)}
              precision={precision}
              onCommit={(h) => {
                const y0 = Math.min(entity.p1.y, entity.p2.y);
                onChange({
                  ...entity,
                  p1: { ...entity.p1, y: y0 },
                  p2: { ...entity.p2, y: y0 + Math.max(0.1, h) },
                });
              }}
            />
          </PropRow>
          <PropRow label="Rotation (°)">
            <NumInput
              value={radToDeg(entity.rotation || 0)}
              precision={1}
              onCommit={(deg) => onChange({ ...entity, rotation: degToRad(deg) })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'polygon' && (
        <>
          <PropRow label="Center X">
            <NumInput
              value={entity.center.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, center: { ...entity.center, x } })}
            />
          </PropRow>
          <PropRow label="Center Y">
            <NumInput
              value={entity.center.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, center: { ...entity.center, y } })}
            />
          </PropRow>
          <PropRow label="Sides">
            <NumInput
              value={entity.sides}
              precision={0}
              onCommit={(s) =>
                onChange({ ...entity, sides: Math.max(3, Math.min(32, Math.round(s))) })
              }
            />
          </PropRow>
          <PropRow label="Radius">
            <NumInput
              value={entity.radius}
              precision={precision}
              onCommit={(r) => onChange({ ...entity, radius: Math.max(0.1, r) })}
            />
          </PropRow>
          <PropRow label="Mode">
            <select
              value={entity.inscribed ? 'inscribed' : 'circumscribed'}
              onChange={(e) =>
                onChange({ ...entity, inscribed: e.target.value === 'inscribed' })
              }
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
            >
              <option value="inscribed">Inscribed</option>
              <option value="circumscribed">Circumscribed</option>
            </select>
          </PropRow>
          <PropRow label="Rotation (°)">
            <NumInput
              value={radToDeg(entity.rotation)}
              precision={1}
              onCommit={(deg) => onChange({ ...entity, rotation: degToRad(deg) })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'ellipse' && (
        <>
          <PropRow label="Center X">
            <NumInput
              value={entity.center.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, center: { ...entity.center, x } })}
            />
          </PropRow>
          <PropRow label="Center Y">
            <NumInput
              value={entity.center.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, center: { ...entity.center, y } })}
            />
          </PropRow>
          <PropRow label="Major R">
            <NumInput
              value={entity.rx}
              precision={precision}
              onCommit={(rx) => onChange({ ...entity, rx: Math.max(0.1, rx) })}
            />
          </PropRow>
          <PropRow label="Minor R">
            <NumInput
              value={entity.ry}
              precision={precision}
              onCommit={(ry) => onChange({ ...entity, ry: Math.max(0.1, ry) })}
            />
          </PropRow>
          <PropRow label="Rotation (°)">
            <NumInput
              value={radToDeg(entity.rotation)}
              precision={1}
              onCommit={(deg) => onChange({ ...entity, rotation: degToRad(deg) })}
            />
          </PropRow>
        </>
      )}

      {(entity.type === 'text' || entity.type === 'mtext') && (
        <>
          <PropRow label="Contents">
            <textarea
              rows={entity.type === 'mtext' ? 3 : 2}
              value={entity.text}
              onChange={(e) => onChange({ ...entity, text: e.target.value })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-1 text-white resize-y leading-snug"
            />
          </PropRow>
          {textStyles.length > 0 && (
            <PropRow label="Text Style">
              <select
                value={entity.styleId}
                onChange={(e) => onChange({ ...entity, styleId: e.target.value })}
                className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
              >
                {textStyles.map((ts) => (
                  <option key={ts.id} value={ts.id}>
                    {ts.name} ({ts.fontFamily})
                  </option>
                ))}
              </select>
            </PropRow>
          )}
          <PropRow label="Pos X">
            <NumInput
              value={entity.position.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, position: { ...entity.position, x } })}
            />
          </PropRow>
          <PropRow label="Pos Y">
            <NumInput
              value={entity.position.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, position: { ...entity.position, y } })}
            />
          </PropRow>
          <PropRow label="Align">
            <select
              value={entity.align}
              onChange={(e) =>
                onChange({ ...entity, align: e.target.value as 'left' | 'center' | 'right' })
              }
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </PropRow>
          <PropRow label="Height">
            <NumInput
              value={entity.height}
              precision={precision}
              onCommit={(h) => onChange({ ...entity, height: Math.max(0.001, h) })}
            />
          </PropRow>
          <PropRow label="Width Fac">
            <NumInput
              value={entity.widthFactor ?? 1}
              precision={2}
              onCommit={(wf) => onChange({ ...entity, widthFactor: Math.max(0.2, Math.min(4, wf)) })}
            />
          </PropRow>
              <PropRow label="Oblique (°)">
                <NumInput
                  value={entity.obliqueAngle ?? 0}
                  precision={1}
                  onCommit={(ob) => onChange({ ...entity, obliqueAngle: Math.max(-85, Math.min(85, ob)) })}
                />
              </PropRow>
              <PropRow label="Justify">
                <select
                  value={entity.justify || ''}
                  onChange={(e) =>
                    onChange({
                      ...entity,
                      justify: (e.target.value || undefined) as TextJustifyCode | undefined,
                    })
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="">Auto (Align)</option>
                  {(['TL', 'TC', 'TR', 'ML', 'MC', 'MR', 'BL', 'BC', 'BR'] as TextJustifyCode[]).map((jc) => (
                    <option key={jc} value={jc}>{jc}</option>
                  ))}
                </select>
              </PropRow>
              {entity.type === 'text' && (
                <PropRow label="Effects">
                  <div className="flex gap-3 text-[10.5px] text-[#cbd5e1]">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={Boolean(entity.backwards)} onChange={(e) => onChange({ ...entity, backwards: e.target.checked })} />
                      <span>Back</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={Boolean(entity.upsideDown)} onChange={(e) => onChange({ ...entity, upsideDown: e.target.checked })} />
                      <span>Upside</span>
                    </label>
                  </div>
                </PropRow>
              )}
              {entity.type === 'mtext' && (
                <>
                  <PropRow label="Line Space">
                    <NumInput
                      value={entity.lineSpacingFactor ?? 1.25}
                      precision={2}
                      onCommit={(ls) => onChange({ ...entity, lineSpacingFactor: Math.max(0.5, Math.min(3, ls)) })}
                    />
                  </PropRow>
                  <PropRow label="Box Width">
                    <NumInput
                      value={entity.width}
                      precision={precision}
                      onCommit={(width) => onChange({ ...entity, width: Math.max(0.01, width) })}
                    />
                  </PropRow>
                  <PropRow label="Bg Mask">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#cbd5e1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(entity.backgroundMask)}
                        onChange={(e) => onChange({ ...entity, backgroundMask: e.target.checked })}
                        className="accent-[#38bdf8]"
                      />
                      <span>Fill Behind Text</span>
                    </label>
                  </PropRow>
                </>
              )}
              <PropRow label="Rotation (°)">
                <NumInput
                  value={entity.rotation}
                  precision={1}
                  onCommit={(rotation) => onChange({ ...entity, rotation })}
                />
              </PropRow>
            </>
          )}

          {entity.type === 'attdef' && (
            <>
              <PropRow label="Tag">
                <input
                  type="text"
                  value={entity.tag}
                  onChange={(e) => onChange({ ...entity, tag: e.target.value.toUpperCase() })}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white font-mono-cad"
                />
              </PropRow>
              <PropRow label="Prompt">
                <input
                  type="text"
                  value={entity.prompt}
                  onChange={(e) => onChange({ ...entity, prompt: e.target.value })}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                />
              </PropRow>
              <PropRow label="Default">
                <input
                  type="text"
                  value={entity.defaultValue}
                  onChange={(e) => onChange({ ...entity, defaultValue: e.target.value })}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                />
              </PropRow>
              <PropRow label="Height">
                <NumInput
                  value={entity.height}
                  precision={precision}
                  onCommit={(h) => onChange({ ...entity, height: Math.max(1, h) })}
                />
              </PropRow>
              <PropRow label="Rotation (°)">
                <NumInput
                  value={entity.rotation}
                  precision={1}
                  onCommit={(rotation) => onChange({ ...entity, rotation })}
                />
              </PropRow>
              <PropRow label="Flags">
                <div className="flex gap-3 text-[10.5px] text-[#cbd5e1]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={Boolean(entity.invisible)} onChange={(e) => onChange({ ...entity, invisible: e.target.checked })} />
                    <span>Invisible</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={Boolean(entity.constant)} onChange={(e) => onChange({ ...entity, constant: e.target.checked })} />
                    <span>Constant</span>
                  </label>
                </div>
              </PropRow>
            </>
          )}

          {entity.type === 'leader' && (() => {
            const effectiveFrame = resolveEffectiveFrameStyle(entity.frameStyle, entity.boxed);
            const resolvedSide = resolveLeaderLandingSide(entity);
            const blockList = Object.keys(blocks || {}).sort();
            const activeStyle = mleaderStyles.find((s) => s.id === entity.styleId);
            return (
              <>
                {onEditLeader && (
                  <button
                    type="button"
                    onClick={() => onEditLeader(entity)}
                    className="w-full py-1 px-2 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] text-[10.5px] font-medium"
                  >
                    Edit Text &amp; Options...
                  </button>
                )}
                <PropRow label="Style">
                  <select
                    value={entity.styleId || activeStyle?.id || mleaderStyles[0]?.id || 'ml_standard'}
                    onChange={(e) => {
                      const nextStyle = mleaderStyles.find((s) => s.id === e.target.value);
                      if (nextStyle) {
                        onChange(applyStyleToLeaderEntity(entity, nextStyle));
                      } else {
                        onChange({ ...entity, styleId: e.target.value });
                      }
                    }}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    {mleaderStyles.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </PropRow>
                <PropRow label="Mode">
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => onChange({ ...entity, isMulti: false })}
                      className={`py-0.5 rounded text-[10px] border ${
                        !entity.isMulti
                          ? 'bg-[#38bdf8] text-[#0f172a] border-[#38bdf8] font-semibold'
                          : 'bg-[#13161c] text-[#94a3b8] border-[#343b48]'
                      }`}
                    >
                      Single
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange({ ...entity, isMulti: true })}
                      className={`py-0.5 rounded text-[10px] border ${
                        entity.isMulti
                          ? 'bg-[#38bdf8] text-[#0f172a] border-[#38bdf8] font-semibold'
                          : 'bg-[#13161c] text-[#94a3b8] border-[#343b48]'
                      }`}
                    >
                      Multileader
                    </button>
                  </div>
                </PropRow>
                {(entity.contentType || 'mtext') !== 'none' && (
                  <PropRow label={entity.contentType === 'block' ? 'Tag Label' : 'Callout'}>
                    <textarea
                      rows={entity.contentType === 'block' ? 1 : 2}
                      value={entity.text}
                      onChange={(e) => onChange({ ...entity, text: e.target.value })}
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-1 text-white resize-y leading-snug"
                    />
                  </PropRow>
                )}
                <PropRow label="Height">
                  <NumInput
                    value={entity.textHeight}
                    precision={2}
                    onCommit={(h) => onChange({ ...entity, textHeight: Math.max(0.01, h) })}
                  />
                </PropRow>
                <PropRow label="Text Style">
                  <select
                    value={entity.textStyleId || activeStyle?.textStyleId || textStyles[0]?.id || 'txt_standard'}
                    onChange={(e) => onChange({ ...entity, textStyleId: e.target.value })}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    {textStyles.map((ts) => (
                      <option key={ts.id} value={ts.id}>
                        {ts.name}
                      </option>
                    ))}
                  </select>
                </PropRow>
                <PropRow label="Leader Type">
                  <select
                    value={entity.leaderType || activeStyle?.leaderType || 'straight'}
                    onChange={(e) => onChange({ ...entity, leaderType: e.target.value as LeaderLineType })}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    <option value="straight">Straight</option>
                    <option value="spline">Spline</option>
                    <option value="none">None</option>
                  </select>
                </PropRow>
                <PropRow label="Arrowhead">
                  <label className="flex items-center gap-1.5 text-[10.5px] text-[#cbd5e1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={entity.hasArrowhead !== false}
                      onChange={(e) => onChange({ ...entity, hasArrowhead: e.target.checked })}
                    />
                    <span>Show Arrow</span>
                  </label>
                </PropRow>
                <PropRow label="Arrow Style">
                  <ArrowStylePicker
                    compact
                    alignMenuRight
                    ariaLabel="Leader Arrowhead Style"
                    value={entity.arrowStyle || activeStyle?.arrowStyle || 'closed'}
                    includeInheritOption={{
                      label: `Style (${getArrowStyleLabel(activeStyle?.arrowStyle)})`,
                      isInherited: entity.arrowStyle === undefined,
                      onSelectInherit: () => onChange({ ...entity, arrowStyle: undefined }),
                    }}
                    onChange={(v) => onChange({ ...entity, arrowStyle: v, hasArrowhead: v !== 'none' })}
                  />
                </PropRow>
                <PropRow label="Arrow Size">
                  <NumInput
                    value={entity.arrowSize ?? activeStyle?.arrowSize ?? Number((entity.textHeight * 0.72).toFixed(2))}
                    precision={2}
                    onCommit={(v) => onChange({ ...entity, arrowSize: Math.max(0.01, v) })}
                  />
                </PropRow>
                <PropRow label="Overall Sc">
                  <NumInput
                    value={entity.overallScale ?? activeStyle?.overallScale ?? 1}
                    precision={2}
                    onCommit={(v) => onChange({ ...entity, overallScale: Math.max(0.05, v) })}
                  />
                </PropRow>
                <PropRow label="Dogleg">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={entity.hasDogleg !== undefined ? entity.hasDogleg : (entity.doglegLength ?? activeStyle?.doglegLength ?? 1) > 0}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const nextLen = checked ? Math.max(entity.textHeight * 0.8, entity.doglegLength || activeStyle?.doglegLength || entity.textHeight * 1.25) : 0;
                        onChange({ ...entity, hasDogleg: checked, doglegLength: nextLen });
                      }}
                    />
                    <NumInput
                      value={entity.doglegLength ?? activeStyle?.doglegLength ?? Number((entity.textHeight * 1.25).toFixed(2))}
                      precision={2}
                      onCommit={(v) => onChange({ ...entity, hasDogleg: v > 0, doglegLength: Math.max(0, v) })}
                    />
                  </div>
                </PropRow>
                <PropRow label="Landing Gap">
                  <NumInput
                    value={entity.landingGap ?? activeStyle?.landingGap ?? Number((entity.textHeight * 0.35).toFixed(2))}
                    precision={2}
                    onCommit={(v) => onChange({ ...entity, landingGap: Math.max(0, v) })}
                  />
                </PropRow>
                <PropRow label="Extend Line">
                  <label className="flex items-center gap-1.5 text-[10.5px] text-[#cbd5e1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(entity.extendLeaderToText ?? activeStyle?.extendLeaderToText)}
                      onChange={(e) => onChange({ ...entity, extendLeaderToText: e.target.checked })}
                    />
                    <span>Extend to Text</span>
                  </label>
                </PropRow>
                <PropRow label="Text Side">
                  <div className="flex items-center gap-1">
                    <select
                      value={entity.textSide || 'auto'}
                      onChange={(e) => onChange({ ...entity, textSide: e.target.value as NonNullable<LeaderEntity['textSide']> })}
                      className="flex-1 min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white"
                    >
                      <option value="auto">Auto ({resolvedSide})</option>
                      <option value="right">Right</option>
                      <option value="left">Left</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onChange({ ...entity, textSide: resolvedSide === 'right' ? 'left' : 'right' })}
                      className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#313d4f] text-[10px] text-[#cbd5e1]"
                      title="Flip landing side"
                    >
                      Flip
                    </button>
                  </div>
                </PropRow>
                <PropRow label="Content">
                  <select
                    value={entity.contentType || activeStyle?.contentType || 'mtext'}
                    onChange={(e) => onChange({ ...entity, contentType: e.target.value as NonNullable<LeaderEntity['contentType']> })}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    <option value="mtext">MText</option>
                    <option value="block">Tag Bubble / Block</option>
                    <option value="none">None</option>
                  </select>
                </PropRow>
                {(entity.contentType || activeStyle?.contentType || 'mtext') === 'block' && (
                  <>
                    <PropRow label="Tag Shape">
                      <select
                        value={entity.tagShape || activeStyle?.tagShape || 'circle'}
                        onChange={(e) => onChange({ ...entity, tagShape: e.target.value as LeaderTagShape })}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        <option value="circle">Circle</option>
                        <option value="hexagon">Hexagon</option>
                        <option value="square">Square</option>
                        <option value="triangle">Triangle</option>
                        <option value="diamond">Diamond</option>
                        <option value="slot">Slot</option>
                        <option value="block">Drawing Block</option>
                      </select>
                    </PropRow>
                    <PropRow label="Tag Size">
                      <NumInput
                        value={entity.tagSize ?? activeStyle?.tagSize ?? Number((entity.textHeight * 1.1).toFixed(2))}
                        precision={2}
                        onCommit={(v) => onChange({ ...entity, tagSize: Math.max(0.01, v) })}
                      />
                    </PropRow>
                    <PropRow label="Block Sc / R">
                      <div className="grid grid-cols-2 gap-1">
                        <NumInput
                          value={entity.blockScale ?? activeStyle?.blockScale ?? 1}
                          precision={2}
                          onCommit={(v) => onChange({ ...entity, blockScale: Math.max(0.05, v) })}
                        />
                        <NumInput
                          value={entity.blockRotation ?? activeStyle?.blockRotation ?? 0}
                          precision={1}
                          onCommit={(v) => onChange({ ...entity, blockRotation: v })}
                        />
                      </div>
                    </PropRow>
                    {(entity.tagShape || activeStyle?.tagShape) === 'block' && (
                      <PropRow label="Block">
                        <select
                          value={entity.blockName || ''}
                          onChange={(e) => onChange({ ...entity, blockName: e.target.value || undefined })}
                          className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                        >
                          <option value="">-- Select --</option>
                          {blockList.map((bn) => (
                            <option key={bn} value={bn}>
                              {bn}
                            </option>
                          ))}
                        </select>
                      </PropRow>
                    )}
                  </>
                )}
                {(entity.contentType || activeStyle?.contentType || 'mtext') === 'mtext' && (
                  <>
                    <PropRow label="Attachment">
                      <select
                        value={entity.textAttachment || activeStyle?.textAttachment || 'middle'}
                        onChange={(e) => onChange({ ...entity, textAttachment: e.target.value as LeaderAttachmentMode })}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        <option value="top">Top Line</option>
                        <option value="middle">Middle</option>
                        <option value="bottom">Bottom Line</option>
                        <option value="underline_top">Underline Top</option>
                        <option value="underline_bottom">Underline Bottom</option>
                      </select>
                    </PropRow>
                    <PropRow label="Align">
                      <select
                        value={entity.textAlign || activeStyle?.textAlign || 'auto'}
                        onChange={(e) => onChange({ ...entity, textAlign: e.target.value as NonNullable<LeaderEntity['textAlign']> })}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        <option value="auto">Auto</option>
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                      </select>
                    </PropRow>
                    <PropRow label="Frame">
                      <select
                        value={effectiveFrame}
                        onChange={(e) => {
                          const fs = e.target.value as LeaderFrameStyle;
                          onChange({ ...entity, frameStyle: fs, boxed: fs !== 'none' });
                        }}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        <option value="none">None</option>
                        <option value="rect">Rectangle</option>
                        <option value="rounded">Rounded</option>
                        <option value="capsule">Capsule</option>
                      </select>
                    </PropRow>
                    <PropRow label="Wrap Width">
                      <NumInput
                        value={entity.textWidth ?? activeStyle?.textWidth ?? 0}
                        precision={1}
                        onCommit={(v) => onChange({ ...entity, textWidth: v > 0 ? v : undefined })}
                      />
                    </PropRow>
                    <PropRow label="Line Space">
                      <NumInput
                        value={entity.lineSpacingFactor ?? activeStyle?.lineSpacingFactor ?? 1.25}
                        precision={2}
                        onCommit={(v) => onChange({ ...entity, lineSpacingFactor: Math.max(0.8, Math.min(3, v)) })}
                      />
                    </PropRow>
                    <PropRow label="Text Format">
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { key: 'fontBold', label: 'B', cls: 'font-bold' },
                            { key: 'fontItalic', label: 'I', cls: 'italic' },
                            { key: 'fontUnderline', label: 'U', cls: 'underline' },
                            { key: 'fontStrikethrough', label: 'S', cls: 'line-through' },
                          ] as const
                        ).map((item) => {
                          const activeFmt = Boolean(entity[item.key] ?? activeStyle?.[item.key]);
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => onChange({ ...entity, [item.key]: !activeFmt })}
                              className={`px-1.5 py-0.5 rounded text-[10px] border ${item.cls} ${
                                activeFmt
                                  ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                                  : 'border-[#343b48] text-[#94a3b8] hover:text-white'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </PropRow>
                    <PropRow label="Text Rot (°)">
                      <select
                        value={String(entity.textRotation ?? activeStyle?.textRotation ?? 0)}
                        onChange={(e) => onChange({ ...entity, textRotation: Number(e.target.value) || 0 })}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white font-mono-cad"
                      >
                        {LEADER_TEXT_ROTATION_PRESETS.map((deg) => (
                          <option key={deg} value={String(deg)}>
                            {deg}°
                          </option>
                        ))}
                      </select>
                    </PropRow>
                    <PropRow label="Prefix">
                      <input
                        type="text"
                        value={entity.textPrefix ?? activeStyle?.textPrefix ?? ''}
                        placeholder="e.g. NOTE: "
                        onChange={(e) => onChange({ ...entity, textPrefix: e.target.value })}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                      />
                    </PropRow>
                    <PropRow label="Suffix">
                      <input
                        type="text"
                        value={entity.textSuffix ?? activeStyle?.textSuffix ?? ''}
                        placeholder="e.g.  (TYP.)"
                        onChange={(e) => onChange({ ...entity, textSuffix: e.target.value })}
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white text-[11px]"
                      />
                    </PropRow>
                    <PropRow label="Affix Mode">
                      <select
                        value={entity.prefixSuffixMode ?? activeStyle?.prefixSuffixMode ?? 'callout'}
                        onChange={(e) =>
                          onChange({ ...entity, prefixSuffixMode: e.target.value as LeaderPrefixSuffixMode })
                        }
                        className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                      >
                        <option value="callout">Whole Callout</option>
                        <option value="each_line">Every Line</option>
                      </select>
                    </PropRow>
                  </>
                )}
                <PropRow label="Arm Angle">
                  <select
                    value={
                      (entity.leaderAnglePreset ?? activeStyle?.leaderAnglePreset) == null
                        ? 'free'
                        : String(entity.leaderAnglePreset ?? activeStyle?.leaderAnglePreset)
                    }
                    onChange={(e) => {
                      const nextPreset = e.target.value === 'free' ? null : Number(e.target.value);
                      if (nextPreset === null) {
                        onChange({ ...entity, leaderAnglePreset: null });
                      } else {
                        onChange({
                          ...applyLeaderAnglePresetToEntity(entity, nextPreset),
                          leaderAnglePreset: nextPreset,
                        });
                      }
                    }}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    {LEADER_ANGLE_PRESETS.map((ang) => (
                      <option key={ang === null ? 'free' : ang} value={ang === null ? 'free' : String(ang)}>
                        {ang === null ? 'Free' : `${ang}°`}
                      </option>
                    ))}
                  </select>
                </PropRow>
                <PropRow label="BG Mask">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={Boolean(entity.backgroundMask)}
                      onChange={(e) => onChange({ ...entity, backgroundMask: e.target.checked })}
                    />
                    {entity.backgroundMask && (
                      <>
                        <input
                          type="color"
                          value={entity.backgroundMaskColor?.startsWith('#') ? entity.backgroundMaskColor : '#0e1116'}
                          onChange={(e) => onChange({ ...entity, backgroundMaskColor: e.target.value })}
                          className="w-6 h-4 bg-transparent border-0 cursor-pointer"
                        />
                        {entity.backgroundMaskColor && (
                          <button
                            type="button"
                            onClick={() => onChange({ ...entity, backgroundMaskColor: undefined })}
                            className="text-[9.5px] text-[#94a3b8] hover:text-white underline"
                          >
                            Auto
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </PropRow>
                <PropRow label="Line Color">
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={entity.leaderColor?.startsWith('#') ? entity.leaderColor : '#38bdf8'}
                      onChange={(e) => onChange({ ...entity, leaderColor: e.target.value })}
                      className="w-6 h-4 bg-transparent border-0 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => onChange({ ...entity, leaderColor: undefined })}
                      className={`px-1 py-0.5 rounded text-[9.5px] border ${
                        !entity.leaderColor ? 'border-[#38bdf8] text-white' : 'border-[#343b48] text-[#94a3b8]'
                      }`}
                    >
                      ByLayer
                    </button>
                  </div>
                </PropRow>
                <PropRow label="Text Color">
                  <div className="flex items-center gap-1">
                    <input
                      type="color"
                      value={entity.textColor?.startsWith('#') ? entity.textColor : '#f8fafc'}
                      onChange={(e) => onChange({ ...entity, textColor: e.target.value })}
                      className="w-6 h-4 bg-transparent border-0 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => onChange({ ...entity, textColor: undefined })}
                      className={`px-1 py-0.5 rounded text-[9.5px] border ${
                        !entity.textColor ? 'border-[#38bdf8] text-white' : 'border-[#343b48] text-[#94a3b8]'
                      }`}
                    >
                      ByLayer
                    </button>
                  </div>
                </PropRow>
                <PropRow label="Annotative">
                  <label className="flex items-center gap-1.5 text-[10.5px] text-[#cbd5e1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(entity.annotative)}
                      onChange={(e) => onChange({ ...entity, annotative: e.target.checked })}
                    />
                    <span>Scale with Annotation</span>
                  </label>
                </PropRow>
                <PropRow label="Branches">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-mono-cad text-[#38bdf8] mr-0.5">{1 + (entity.branches?.length || 0)}</span>
                    {onRunCommand ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onRunCommand('ADD_LEADER')}
                          className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[9.5px]"
                        >
                          Pick +Add
                        </button>
                        {(entity.branches?.length || 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => onRunCommand('REMOVE_LEADER')}
                            className="px-1.5 py-0.5 rounded bg-[#2c1d22] hover:bg-[#47242e] text-[#fca5a5] text-[9.5px]"
                          >
                            Pick -Rem
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const basePt = entity.points[0] || { x: 0, y: 0 };
                          onChange(addBranchToLeader(entity, { x: basePt.x - 400, y: basePt.y - 400 }));
                        }}
                        className="px-1.5 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[9.5px]"
                      >
                        +Branch
                      </button>
                    )}
                    {(entity.branches?.length || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => onChange(removeBranchFromLeader(entity, (entity.branches?.length || 1) - 1))}
                        className="px-1.5 py-0.5 rounded bg-[#2c1d22] text-[#fca5a5] text-[9.5px]"
                      >
                        -Last
                      </button>
                    )}
                  </div>
                </PropRow>
                {onOpenSystemModal && (
                  <button
                    type="button"
                    onClick={() => onOpenSystemModal('mleaderstyle')}
                    className="w-full py-1 px-2 rounded bg-[#232b38] hover:bg-[#313d4f] text-[#7dd3fc] text-[10.5px]"
                  >
                    Multileader Styles (MLEADERSTYLE)...
                  </button>
                )}
              </>
            );
          })()}
          {entity.type === 'leader' && (
            <>
              {entity.points.length > 0 && (
                <>
                  <PropRow label="Arrow X">
                    <NumInput
                      value={entity.points[0].x}
                      precision={precision}
                      onCommit={(x) =>
                        onChange({
                          ...entity,
                          points: entity.points.map((pt, i) => (i === 0 ? { ...pt, x } : pt)),
                        })
                      }
                    />
                  </PropRow>
                  <PropRow label="Arrow Y">
                    <NumInput
                      value={entity.points[0].y}
                      precision={precision}
                      onCommit={(y) =>
                        onChange({
                          ...entity,
                          points: entity.points.map((pt, i) => (i === 0 ? { ...pt, y } : pt)),
                        })
                      }
                    />
                  </PropRow>
                </>
              )}
              {entity.points.length > 1 && (
                <>
                  <PropRow label="Land X">
                    <NumInput
                      value={entity.points[entity.points.length - 1].x}
                      precision={precision}
                      onCommit={(x) =>
                        onChange({
                          ...entity,
                          points: entity.points.map((pt, i) =>
                            i === entity.points.length - 1 ? { ...pt, x } : pt
                          ),
                        })
                      }
                    />
                  </PropRow>
                  <PropRow label="Land Y">
                    <NumInput
                      value={entity.points[entity.points.length - 1].y}
                      precision={precision}
                      onCommit={(y) =>
                        onChange({
                          ...entity,
                          points: entity.points.map((pt, i) =>
                            i === entity.points.length - 1 ? { ...pt, y } : pt
                          ),
                        })
                      }
                    />
                  </PropRow>
                </>
              )}
            </>
          )}

          {entity.type === 'table' && (
            <>
              <PropRow label="Dimensions">
                <span className="text-white font-mono-cad">{entity.rows} rows × {entity.cols} cols</span>
              </PropRow>
              <PropRow label="Title / Hdr">
                <div className="flex gap-3 text-[10.5px] text-[#cbd5e1]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={Boolean(entity.titleRow)} onChange={(e) => onChange({ ...entity, titleRow: e.target.checked })} />
                    <span>Title</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={entity.headerRow !== false} onChange={(e) => onChange({ ...entity, headerRow: e.target.checked })} />
                    <span>Header</span>
                  </label>
                </div>
              </PropRow>
              <PropRow label="Text Height">
                <NumInput value={entity.textHeight} precision={1} onCommit={(h) => onChange({ ...entity, textHeight: Math.max(10, h) })} />
              </PropRow>
              {onOpenSystemModal && (
                <button
                  type="button"
                  onClick={() => onOpenSystemModal('tableedit', { entityId: entity.id })}
                  className="w-full py-1.5 px-2 rounded bg-[#0f2936] hover:bg-[#173e52] border border-[#0284c7]/50 text-[#7dd3fc] text-[11px] font-medium"
                >
                  Open Table Spreadsheet Editor...
                </button>
              )}
            </>
          )}

          {entity.type === 'hatch' && (
            <>
              <PropRow label="Pattern">
                <select
                  value={entity.pattern}
                  onChange={(e) =>
                    onChange({
                      ...entity,
                      pattern: e.target.value as HatchPatternName,
                      definitionLines: undefined,
                    })
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  {HATCH_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <optgroup key={cat} label={cat}>
                      {HATCH_PATTERN_CATALOG.filter((p) => p.category === cat).map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </PropRow>
              {entity.pattern === 'GRADIENT' ? (
                <>
                  <PropRow label="Grad Shape">
                    <select
                      value={entity.gradientType || 'linear'}
                      onChange={(e) =>
                        onChange({ ...entity, gradientType: e.target.value as any })
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                    >
                      {GRADIENT_PRESET_CATALOG.map((gp) => (
                        <option key={gp.id} value={gp.id}>
                          {gp.label}
                        </option>
                      ))}
                    </select>
                  </PropRow>
                  <PropRow label="Grad Angle">
                    <NumInput
                      value={entity.gradientAngle ?? entity.angle}
                      precision={1}
                      onCommit={(a) => onChange({ ...entity, gradientAngle: a })}
                    />
                  </PropRow>
                </>
              ) : (
                <>
                  <PropRow label={entity.pattern === 'USER' ? 'Spacing' : 'Scale'}>
                    <NumInput
                      value={entity.pattern === 'USER' ? (entity.customSpacing ?? entity.scale) : entity.scale}
                      precision={2}
                      onCommit={(v) =>
                        onChange(
                          entity.pattern === 'USER'
                            ? { ...entity, customSpacing: Math.max(0.1, v), definitionLines: undefined }
                            : { ...entity, scale: Math.max(0.01, v), definitionLines: undefined }
                        )
                      }
                    />
                  </PropRow>
                  <PropRow label="Angle (°)">
                    <NumInput
                      value={entity.angle}
                      precision={1}
                      onCommit={(angle) => onChange({ ...entity, angle, definitionLines: undefined })}
                    />
                  </PropRow>
                  {entity.pattern !== 'SOLID' && (
                    <PropRow label="Double">
                      <label className="flex items-center gap-1.5 text-white cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(entity.doubleHatch)}
                          onChange={(e) =>
                            onChange({
                              ...entity,
                              doubleHatch: e.target.checked,
                              definitionLines: undefined,
                            })
                          }
                        />
                        <span>+90° Cross</span>
                      </label>
                    </PropRow>
                  )}
                </>
              )}
              <PropRow label="Island Mode">
                <select
                  value={entity.hatchStyle ?? 0}
                  onChange={(e) => onChange({ ...entity, hatchStyle: Number(e.target.value) })}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value={0}>0: Normal</option>
                  <option value={1}>1: Outer Only</option>
                  <option value={2}>2: Ignore</option>
                </select>
              </PropRow>
              <PropRow label="Bg Fill">
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={entity.backgroundColor || '#1e293b'}
                    onChange={(e) => onChange({ ...entity, backgroundColor: e.target.value })}
                    className="w-6 h-5 bg-transparent border-0"
                  />
                  {entity.backgroundColor && (
                    <button
                      type="button"
                      onClick={() => onChange({ ...entity, backgroundColor: undefined })}
                      className="px-1.5 py-0.5 rounded bg-[#232b38] text-[10px] text-[#94a3b8]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </PropRow>
              <PropRow label="Origin X">
                <NumInput
                  value={entity.origin?.x ?? 0}
                  precision={1}
                  onCommit={(ox) =>
                    onChange({
                      ...entity,
                      origin: { x: ox, y: entity.origin?.y ?? 0 },
                      definitionLines: undefined,
                    })
                  }
                />
              </PropRow>
              <PropRow label="Origin Y">
                <NumInput
                  value={entity.origin?.y ?? 0}
                  precision={1}
                  onCommit={(oy) =>
                    onChange({
                      ...entity,
                      origin: { x: entity.origin?.x ?? 0, y: oy },
                      definitionLines: undefined,
                    })
                  }
                />
              </PropRow>
              <PropRow label="Boundary Pts">
                <span className="text-white font-mono-cad tabular-nums">
                  {entity.boundary.length}
                  {entity.holes && entity.holes.length > 0 ? ` (${entity.holes.length} islands)` : ''}
                </span>
              </PropRow>
              {onOpenSystemModal && (
                <button
                  type="button"
                  onClick={() => onOpenSystemModal('hatchedit', { entityId: entity.id })}
                  className="w-full py-1 px-2 rounded bg-[#0f2936] hover:bg-[#173e52] border border-[#0284c7]/50 text-[#7dd3fc] text-[10.5px]"
                >
                  Open Hatch & Gradient Editor (HATCHEDIT)...
                </button>
              )}
            </>
          )}

          {entity.type === 'blockref' && (
            <>
              <PropRow label="Block">
                <span className="text-white font-medium">{entity.blockName}</span>
              </PropRow>
              <PropRow label="Pos X">
                <NumInput
                  value={entity.position.x}
                  precision={precision}
                  onCommit={(x) => onChange({ ...entity, position: { ...entity.position, x } })}
                />
              </PropRow>
              <PropRow label="Pos Y">
                <NumInput
                  value={entity.position.y}
                  precision={precision}
                  onCommit={(y) => onChange({ ...entity, position: { ...entity.position, y } })}
                />
              </PropRow>
              <PropRow label="Scale X">
                <NumInput
                  value={entity.scaleX}
                  precision={2}
                  onCommit={(scaleX) => onChange({ ...entity, scaleX: scaleX || 1 })}
                />
              </PropRow>
              <PropRow label="Scale Y">
                <NumInput
                  value={entity.scaleY}
                  precision={2}
                  onCommit={(scaleY) => onChange({ ...entity, scaleY: scaleY || 1 })}
                />
              </PropRow>
              <PropRow label="Rotation (°)">
                <NumInput
                  value={entity.rotation}
                  precision={1}
                  onCommit={(rotation) => onChange({ ...entity, rotation })}
                />
              </PropRow>
              <PropRow label="Members">
                <span className="text-[#94a3b8] font-mono-cad tabular-nums">
                  {blocks[entity.blockName]?.entities.length ?? 0} objects
                </span>
              </PropRow>
              {onOpenSystemModal && (
                <div className="grid grid-cols-2 gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenSystemModal('eattedit', { entityId: entity.id })}
                    className="py-1 px-2 rounded bg-[#0f2936] hover:bg-[#173e52] border border-[#0284c7]/50 text-[#7dd3fc] text-[10.5px]"
                  >
                    Attributes...
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSystemModal('bedit', { blockName: entity.blockName })}
                    className="py-1 px-2 rounded bg-[#232b38] hover:bg-[#313d4f] text-[#cbd5e1] text-[10.5px]"
                  >
                    Block Editor...
                  </button>
                </div>
              )}
            </>
          )}

      {entity.type === 'dimension' && (() => {
        const baseStyle = dimStyles.find((s) => s.id === entity.styleId) || dimStyles[0];
        const eff = resolveEffectiveDimStyle(entity, baseStyle);
        const liveLabel = formatDimensionText(entity, baseStyle, units, settings);
        const patchDim = (patch: Partial<DimensionEntity>) => onChange({ ...entity, ...patch });
        const hasOverrides = Boolean(
          entity.overrideText ||
            entity.textPrefix ||
            entity.textSuffix ||
            entity.textHeight !== undefined ||
            entity.arrowSize !== undefined ||
            entity.arrowStyle !== undefined ||
            entity.arrowStyle2 !== undefined ||
            entity.leaderArrowStyle !== undefined ||
            entity.overallScale !== undefined ||
            entity.extLineOffset !== undefined ||
            entity.extLineExtend !== undefined ||
            entity.dimLineExtendBeyondTicks !== undefined ||
            entity.dimLineGap !== undefined ||
            entity.fixedExtLineLength !== undefined ||
            entity.fixedExtLineLen !== undefined ||
            entity.centerMarkMode !== undefined ||
            entity.centerMarkSize !== undefined ||
            entity.precision !== undefined ||
            entity.decimalSeparator !== undefined ||
            entity.unitFormat !== undefined ||
            entity.zeroSuppressionLeading !== undefined ||
            entity.zeroSuppressionTrailing !== undefined ||
            entity.scaleFactor !== undefined ||
            entity.textPlacement !== undefined ||
            entity.textRotation !== undefined ||
            entity.textRotationDeg !== undefined ||
            entity.textOffset !== undefined ||
            entity.textColor !== undefined ||
            entity.dimLineColor !== undefined ||
            entity.extLineColor !== undefined ||
            entity.textBackgroundMask ||
            entity.fitMode !== undefined ||
            entity.suppressDimLine1 ||
            entity.suppressDimLine2 ||
            entity.suppressExtLine1 ||
            entity.suppressExtLine2 ||
            entity.flipArrows ||
            entity.alternateUnits !== undefined ||
            (entity.toleranceMode && entity.toleranceMode !== 'none')
        );
        const resetOverrides = () =>
          onChange({
            ...entity,
            overrideText: undefined,
            textPrefix: undefined,
            textSuffix: undefined,
            textHeight: undefined,
            arrowSize: undefined,
            arrowStyle: undefined,
            arrowStyle2: undefined,
            leaderArrowStyle: undefined,
            overallScale: undefined,
            extLineOffset: undefined,
            extLineExtend: undefined,
            dimLineExtendBeyondTicks: undefined,
            dimLineGap: undefined,
            fixedExtLineLength: undefined,
            fixedExtLineLen: undefined,
            centerMarkMode: undefined,
            centerMarkSize: undefined,
            precision: undefined,
            decimalSeparator: undefined,
            unitFormat: undefined,
            zeroSuppressionLeading: undefined,
            zeroSuppressionTrailing: undefined,
            scaleFactor: undefined,
            textPlacement: undefined,
            textRotation: undefined,
            textRotationDeg: undefined,
            textOffset: undefined,
            textColor: undefined,
            dimLineColor: undefined,
            extLineColor: undefined,
            textBackgroundMask: undefined,
            fitMode: undefined,
            suppressDimLine1: undefined,
            suppressDimLine2: undefined,
            suppressExtLine1: undefined,
            suppressExtLine2: undefined,
            flipArrows: undefined,
            alternateUnits: undefined,
            alternateMultiplier: undefined,
            alternateSuffix: undefined,
            alternatePrecision: undefined,
            toleranceMode: undefined,
            toleranceUpper: undefined,
            toleranceLower: undefined,
          });

        return (
          <div className="space-y-2 pt-0.5">
            {/* Live Preview & Actions */}
            <div className="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-[#141820] border border-[#2f3643]">
              <div className="min-w-0">
                <div className="text-[9px] uppercase tracking-wider text-[#64748b]">
                  {entity.subtype} Dimension
                </div>
                <div className="font-mono-cad text-[12px] font-semibold text-[#22d3ee] truncate">
                  {liveLabel || '(Empty)'}
                </div>
              </div>
              {hasOverrides && (
                <button
                  type="button"
                  onClick={resetOverrides}
                  title="Clear all per-dimension overrides and inherit from Style"
                  className="px-1.5 py-0.5 rounded bg-[#2a313e] hover:bg-[#ef4444]/80 hover:text-white text-[10px] text-[#fde68a] shrink-0 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Dimension Style & Orientation */}
            <div className="space-y-1.5 pt-1 border-t border-[#2c3340]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[#94a3b8]">STYLE &amp; ORIENTATION</span>
                {onOpenDimStyle && (
                  <button
                    type="button"
                    onClick={onOpenDimStyle}
                    className="text-[10px] text-[#38bdf8] hover:underline"
                  >
                    DimStyle...
                  </button>
                )}
              </div>
              <PropRow label="Dim Style">
                <select
                  value={entity.styleId}
                  onChange={(e) => patchDim({ styleId: e.target.value })}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  {dimStyles.map((ds) => (
                    <option key={ds.id} value={ds.id}>
                      {ds.name}
                    </option>
                  ))}
                </select>
              </PropRow>
              {entity.subtype === 'linear' && (
                <PropRow label="Axis">
                  <select
                    value={entity.linearAxis || 'auto'}
                    onChange={(e) =>
                      patchDim({
                        linearAxis: e.target.value as 'auto' | 'horizontal' | 'vertical',
                      })
                    }
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    <option value="auto">Auto (By Text Pos)</option>
                    <option value="horizontal">Horizontal (ΔX)</option>
                    <option value="vertical">Vertical (ΔY)</option>
                  </select>
                </PropRow>
              )}
              {entity.subtype === 'ordinate' && (
                <PropRow label="Ordinate">
                  <select
                    value={entity.ordinateAxis || 'X'}
                    onChange={(e) =>
                      patchDim({ ordinateAxis: e.target.value as 'X' | 'Y' })
                    }
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    <option value="X">X Datum</option>
                    <option value="Y">Y Datum</option>
                  </select>
                </PropRow>
              )}
              {(entity.subtype === 'linear' || entity.subtype === 'aligned') && (
                <PropRow label="Direction">
                  <button
                    type="button"
                    onClick={() => patchDim({ p1: entity.p2, p2: entity.p1 })}
                    className="w-full py-0.5 px-2 rounded bg-[#232934] hover:bg-[#313948] border border-[#3a4354] text-[#e2e8f0] text-[10px] font-medium"
                  >
                    Swap Origin Points (P1 ↔ P2)
                  </button>
                </PropRow>
              )}
            </div>

            {/* Text & Primary Units */}
            <div className="space-y-1.5 pt-1.5 border-t border-[#2c3340]">
              <div className="text-[10px] font-semibold text-[#94a3b8]">TEXT &amp; UNITS</div>
              <PropRow label="Override">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="Auto (use <> for value)"
                    value={entity.overrideText || ''}
                    onChange={(e) => patchDim({ overrideText: e.target.value })}
                    className="w-full min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white placeholder-[#64748b]"
                  />
                  {entity.overrideText && (
                    <button
                      type="button"
                      onClick={() => patchDim({ overrideText: '' })}
                      title="Reset to automatic value"
                      className="px-1.5 py-0.5 rounded bg-[#2a313e] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[10px] text-[#cbd5e1] shrink-0"
                    >
                      Auto
                    </button>
                  )}
                </div>
              </PropRow>
              <PropRow label="Prefix / Suf">
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="text"
                    placeholder="Prefix (Ø, TYP)"
                    value={entity.textPrefix || ''}
                    onChange={(e) => patchDim({ textPrefix: e.target.value })}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white placeholder-[#64748b]"
                  />
                  <input
                    type="text"
                    placeholder="Suffix (mm, MAX)"
                    value={entity.textSuffix || ''}
                    onChange={(e) => patchDim({ textSuffix: e.target.value })}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white placeholder-[#64748b]"
                  />
                </div>
              </PropRow>
              <PropRow label="Unit Fmt">
                <select
                  value={entity.unitFormat ?? '__INHERIT__'}
                  onChange={(e) =>
                    patchDim({
                      unitFormat:
                        e.target.value === '__INHERIT__'
                          ? undefined
                          : (e.target.value as LinearUnitFormat),
                    })
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="__INHERIT__">Style ({baseStyle?.unitFormat || 'Decimal'})</option>
                  <option value="Decimal">Decimal</option>
                  <option value="Architectural">Architectural (ft-in)</option>
                  <option value="Engineering">Engineering (ft-dec)</option>
                  <option value="Fractional">Fractional</option>
                  <option value="Scientific">Scientific</option>
                </select>
              </PropRow>
              <PropRow label="Precision">
                <div className="grid grid-cols-2 gap-1">
                  <select
                    value={entity.precision === undefined ? '__INHERIT__' : String(entity.precision)}
                    onChange={(e) =>
                      patchDim({
                        precision:
                          e.target.value === '__INHERIT__' ? undefined : Number(e.target.value),
                      })
                    }
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white tabular-nums"
                  >
                    <option value="__INHERIT__">Style ({baseStyle?.precision ?? 2})</option>
                    {[0, 1, 2, 3, 4, 5, 6].map((p) => (
                      <option key={p} value={p}>
                        {p} dec
                      </option>
                    ))}
                  </select>
                  <select
                    value={entity.decimalSeparator ?? '__INHERIT__'}
                    onChange={(e) =>
                      patchDim({
                        decimalSeparator:
                          e.target.value === '__INHERIT__'
                            ? undefined
                            : (e.target.value as '.' | ','),
                      })
                    }
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white"
                  >
                    <option value="__INHERIT__">Sep ({baseStyle?.decimalSeparator || '.'})</option>
                    <option value=".">Dot (.)</option>
                    <option value=",">Comma (,)</option>
                  </select>
                </div>
              </PropRow>
              <PropRow label="Scale Fac">
                <NumInput
                  value={eff.scaleFactor}
                  precision={4}
                  onCommit={(v) => patchDim({ scaleFactor: Math.max(0.0001, v) })}
                />
              </PropRow>
              <PropRow label="Zero Supp">
                <div className="flex items-center gap-3 text-[10px] text-[#cbd5e1]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eff.zeroSuppressionLeading}
                      onChange={(e) => patchDim({ zeroSuppressionLeading: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    <span>Leading</span>
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eff.zeroSuppressionTrailing}
                      onChange={(e) => patchDim({ zeroSuppressionTrailing: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    <span>Trailing</span>
                  </label>
                </div>
              </PropRow>
              <PropRow label="Dual Units">
                <select
                  value={
                    entity.alternateUnits === undefined
                      ? '__INHERIT__'
                      : entity.alternateUnits
                        ? 'on'
                        : 'off'
                  }
                  onChange={(e) =>
                    patchDim({
                      alternateUnits:
                        e.target.value === '__INHERIT__' ? undefined : e.target.value === 'on',
                    })
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="__INHERIT__">
                    Style ({baseStyle?.alternateUnits ? 'On' : 'Off'})
                  </option>
                  <option value="on">Show Dual [Alt]</option>
                  <option value="off">Single Unit Only</option>
                </select>
              </PropRow>
            </div>

            {/* Text Appearance */}
            <div className="space-y-1.5 pt-1.5 border-t border-[#2c3340]">
              <div className="text-[10px] font-semibold text-[#94a3b8]">TEXT APPEARANCE</div>
              <PropRow label="Text Height">
                <div className="flex items-center gap-1">
                  <div className="flex-1">
                    <NumInput
                      value={eff.textHeight}
                      precision={precision}
                      onCommit={(v) => patchDim({ textHeight: Math.max(0.001, v) })}
                    />
                  </div>
                  {entity.textHeight !== undefined && (
                    <button
                      type="button"
                      onClick={() => patchDim({ textHeight: undefined })}
                      title="Inherit from DimStyle"
                      className="px-1.5 py-0.5 rounded bg-[#2a313e] text-[10px] text-[#94a3b8] hover:text-white shrink-0"
                    >
                      Sty
                    </button>
                  )}
                </div>
              </PropRow>
              <PropRow label="Text Color">
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={eff.textColor}
                    onChange={(e) => patchDim({ textColor: e.target.value })}
                    className="w-6 h-5 bg-transparent border-0 cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] font-mono-cad text-[#cbd5e1] flex-1 truncate">
                    {entity.textColor || 'Inherit'}
                  </span>
                  {entity.textColor && (
                    <button
                      type="button"
                      onClick={() => patchDim({ textColor: undefined })}
                      className="px-1.5 py-0.5 rounded bg-[#2a313e] text-[10px] text-[#94a3b8] hover:text-white"
                    >
                      Auto
                    </button>
                  )}
                </div>
              </PropRow>
              <PropRow label="Placement">
                <select
                  value={eff.textPlacement}
                  onChange={(e) =>
                    patchDim({
                      textPlacement: e.target.value as 'above' | 'centered' | 'below',
                    })
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="centered">Centered (Break Line)</option>
                  <option value="above">Above Dimension Line</option>
                  <option value="below">Below Dimension Line</option>
                </select>
              </PropRow>
              <PropRow label="Rotation">
                <div className="flex items-center gap-1">
                  <select
                    value={eff.textRotation}
                    onChange={(e) =>
                      patchDim({
                        textRotation: e.target.value as 'aligned' | 'horizontal' | 'custom',
                      })
                    }
                    className="flex-1 min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white"
                  >
                    <option value="aligned">Aligned w/ Line</option>
                    <option value="horizontal">Always Horizontal</option>
                    <option value="custom">Custom Angle</option>
                  </select>
                  {eff.textRotation === 'custom' && (
                    <div className="w-14 shrink-0">
                      <NumInput
                        value={eff.textRotationDeg}
                        precision={1}
                        onCommit={(deg) => patchDim({ textRotationDeg: deg })}
                      />
                    </div>
                  )}
                </div>
              </PropRow>
              <PropRow label="Text Offset">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <NumInput
                      value={eff.textOffset}
                      precision={precision}
                      onCommit={(v) => patchDim({ textOffset: v })}
                    />
                  </div>
                  <label className="flex items-center gap-1 text-[10px] text-[#cbd5e1] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={eff.textBackgroundMask}
                      onChange={(e) => patchDim({ textBackgroundMask: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Mask
                  </label>
                </div>
              </PropRow>
            </div>

            {/* Lines & Arrows */}
            <div className="space-y-1.5 pt-1.5 border-t border-[#2c3340]">
              <div className="text-[10px] font-semibold text-[#94a3b8]">LINES &amp; ARROWS</div>
              <PropRow label="Arrow 1">
                <ArrowStylePicker
                  compact
                  alignMenuRight
                  ariaLabel="First Arrowhead Style"
                  value={eff.arrowStyle}
                  includeInheritOption={{
                    label: `Style (${getArrowStyleLabel(baseStyle?.arrowStyle)})`,
                    isInherited: entity.arrowStyle === undefined,
                    onSelectInherit: () => patchDim({ arrowStyle: undefined }),
                  }}
                  onChange={(v) => patchDim({ arrowStyle: v })}
                />
              </PropRow>
              <PropRow label="Arrow 2">
                <ArrowStylePicker
                  compact
                  alignMenuRight
                  ariaLabel="Second Arrowhead Style"
                  value={eff.arrowStyle2}
                  includeInheritOption={{
                    label: `Match 1 (${getArrowStyleLabel(eff.arrowStyle)})`,
                    isInherited: entity.arrowStyle2 === undefined,
                    onSelectInherit: () => patchDim({ arrowStyle2: undefined }),
                  }}
                  onChange={(v) => patchDim({ arrowStyle2: v })}
                />
              </PropRow>
              <PropRow label="Leader Arr">
                <ArrowStylePicker
                  compact
                  alignMenuRight
                  ariaLabel="Radial Leader Arrowhead Style"
                  value={eff.leaderArrowStyle}
                  includeInheritOption={{
                    label: `Style (${getArrowStyleLabel(baseStyle?.leaderArrowStyle || baseStyle?.arrowStyle)})`,
                    isInherited: entity.leaderArrowStyle === undefined,
                    onSelectInherit: () => patchDim({ leaderArrowStyle: undefined }),
                  }}
                  onChange={(v) => patchDim({ leaderArrowStyle: v })}
                />
              </PropRow>
              <PropRow label="Arrow Size">
                <div className="flex items-center gap-1.5">
                  <div className="flex-1">
                    <NumInput
                      value={eff.arrowSize}
                      precision={precision}
                      onCommit={(v) => patchDim({ arrowSize: Math.max(0.001, v) })}
                    />
                  </div>
                  <label className="flex items-center gap-1 text-[10px] text-[#cbd5e1] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={eff.flipArrows}
                      onChange={(e) => patchDim({ flipArrows: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Flip
                  </label>
                </div>
              </PropRow>
              <PropRow label="Overall Sc">
                <NumInput
                  value={eff.overallScale}
                  precision={2}
                  onCommit={(v) => patchDim({ overallScale: Math.max(0.05, v) })}
                />
              </PropRow>
              <PropRow label="Fit Mode">
                <select
                  value={eff.fitMode}
                  onChange={(e) => patchDim({ fitMode: e.target.value as DimensionFitMode })}
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="best">Best Fit</option>
                  <option value="arrows">Arrows Outside First</option>
                  <option value="text">Text Outside First</option>
                  <option value="both">Both Outside</option>
                  <option value="always_inside">Always Inside</option>
                </select>
              </PropRow>
              {(entity.subtype === 'radius' || entity.subtype === 'diameter' || entity.subtype === 'arcLength') && (
                <PropRow label="Center Mark">
                  <div className="grid grid-cols-[1fr_54px] gap-1">
                    <select
                      value={eff.centerMarkMode}
                      onChange={(e) => patchDim({ centerMarkMode: e.target.value as DimensionCenterMarkMode })}
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white"
                    >
                      <option value="mark">Mark</option>
                      <option value="line">Centerline</option>
                      <option value="none">None</option>
                    </select>
                    <NumInput
                      value={eff.centerMarkSize}
                      precision={precision}
                      onCommit={(v) => patchDim({ centerMarkSize: Math.max(0, v) })}
                    />
                  </div>
                </PropRow>
              )}
              <PropRow label="DimLine Clr">
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={eff.dimLineColor}
                    onChange={(e) => patchDim({ dimLineColor: e.target.value })}
                    className="w-6 h-5 bg-transparent border-0 cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] font-mono-cad text-[#cbd5e1] flex-1 truncate">
                    {entity.dimLineColor || 'Inherit'}
                  </span>
                  {entity.dimLineColor && (
                    <button
                      type="button"
                      onClick={() => patchDim({ dimLineColor: undefined })}
                      className="px-1.5 py-0.5 rounded bg-[#2a313e] text-[10px] text-[#94a3b8] hover:text-white"
                    >
                      Auto
                    </button>
                  )}
                </div>
              </PropRow>
              <PropRow label="ExtLine Clr">
                <div className="flex items-center gap-1">
                  <input
                    type="color"
                    value={eff.extLineColor}
                    onChange={(e) => patchDim({ extLineColor: e.target.value })}
                    className="w-6 h-5 bg-transparent border-0 cursor-pointer shrink-0"
                  />
                  <span className="text-[10px] font-mono-cad text-[#cbd5e1] flex-1 truncate">
                    {entity.extLineColor || 'Inherit'}
                  </span>
                  {entity.extLineColor && (
                    <button
                      type="button"
                      onClick={() => patchDim({ extLineColor: undefined })}
                      className="px-1.5 py-0.5 rounded bg-[#2a313e] text-[10px] text-[#94a3b8] hover:text-white"
                    >
                      Auto
                    </button>
                  )}
                </div>
              </PropRow>
              <PropRow label="Ext Off / Ext">
                <div className="grid grid-cols-2 gap-1">
                  <NumInput
                    value={eff.extLineOffset}
                    precision={precision}
                    onCommit={(v) => patchDim({ extLineOffset: Math.max(0, v) })}
                  />
                  <NumInput
                    value={eff.extLineExtend}
                    precision={precision}
                    onCommit={(v) => patchDim({ extLineExtend: Math.max(0, v) })}
                  />
                </div>
              </PropRow>
              <PropRow label="Fixed Ext">
                <div className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={eff.fixedExtLineLength}
                    onChange={(e) => patchDim({ fixedExtLineLength: e.target.checked })}
                    className="accent-[#38bdf8]"
                  />
                  <div className="flex-1">
                    <NumInput
                      value={eff.fixedExtLineLen}
                      precision={precision}
                      onCommit={(v) => patchDim({ fixedExtLineLength: true, fixedExtLineLen: Math.max(0.01, v) })}
                    />
                  </div>
                </div>
              </PropRow>
              <PropRow label="Ext Ticks">
                <NumInput
                  value={eff.dimLineExtendBeyondTicks}
                  precision={precision}
                  onCommit={(v) => patchDim({ dimLineExtendBeyondTicks: Math.max(0, v) })}
                />
              </PropRow>
              <PropRow label="Dim Line Gap">
                <NumInput
                  value={eff.dimLineGap}
                  precision={precision}
                  onCommit={(v) => patchDim({ dimLineGap: Math.max(0, v) })}
                />
              </PropRow>
              <PropRow label="Suppress">
                <div className="grid grid-cols-2 gap-1 text-[10px] text-[#cbd5e1]">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eff.suppressDimLine1}
                      onChange={(e) => patchDim({ suppressDimLine1: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Dim 1
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eff.suppressDimLine2}
                      onChange={(e) => patchDim({ suppressDimLine2: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Dim 2
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eff.suppressExtLine1}
                      onChange={(e) => patchDim({ suppressExtLine1: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Ext 1
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eff.suppressExtLine2}
                      onChange={(e) => patchDim({ suppressExtLine2: e.target.checked })}
                      className="accent-[#38bdf8]"
                    />
                    Ext 2
                  </label>
                </div>
              </PropRow>
            </div>

            {/* Tolerances */}
            <div className="space-y-1.5 pt-1.5 border-t border-[#2c3340]">
              <div className="text-[10px] font-semibold text-[#94a3b8]">TOLERANCES</div>
              <PropRow label="Tolerance">
                <select
                  value={eff.toleranceMode}
                  onChange={(e) =>
                    patchDim({ toleranceMode: e.target.value as DimensionToleranceMode })
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="none">None</option>
                  <option value="symmetrical">Symmetrical (±)</option>
                  <option value="deviation">Deviation (+ / -)</option>
                  <option value="limits">Limits (Min–Max)</option>
                </select>
              </PropRow>
              {eff.toleranceMode !== 'none' && (
                <PropRow label={eff.toleranceMode === 'symmetrical' ? 'Tol (±)' : 'Up / Low'}>
                  <div className="grid grid-cols-2 gap-1">
                    <NumInput
                      value={eff.toleranceUpper}
                      precision={precision}
                      onCommit={(v) => patchDim({ toleranceUpper: Math.max(0, v) })}
                    />
                    {eff.toleranceMode !== 'symmetrical' && (
                      <NumInput
                        value={eff.toleranceLower}
                        precision={precision}
                        onCommit={(v) => patchDim({ toleranceLower: Math.max(0, v) })}
                      />
                    )}
                  </div>
                </PropRow>
              )}
            </div>

            {/* Exact Geometry Coordinates */}
            <div className="space-y-1.5 pt-1.5 border-t border-[#2c3340]">
              <div className="text-[10px] font-semibold text-[#94a3b8]">ANCHOR COORDINATES</div>
              <PropRow label="P1 X / Y">
                <div className="grid grid-cols-2 gap-1">
                  <NumInput
                    value={entity.p1.x}
                    precision={precision}
                    onCommit={(x) => patchDim({ p1: { ...entity.p1, x } })}
                  />
                  <NumInput
                    value={entity.p1.y}
                    precision={precision}
                    onCommit={(y) => patchDim({ p1: { ...entity.p1, y } })}
                  />
                </div>
              </PropRow>
              <PropRow label="P2 X / Y">
                <div className="grid grid-cols-2 gap-1">
                  <NumInput
                    value={entity.p2.x}
                    precision={precision}
                    onCommit={(x) => patchDim({ p2: { ...entity.p2, x } })}
                  />
                  <NumInput
                    value={entity.p2.y}
                    precision={precision}
                    onCommit={(y) => patchDim({ p2: { ...entity.p2, y } })}
                  />
                </div>
              </PropRow>
              {entity.p3 && (
                <PropRow label="P3 X / Y">
                  <div className="grid grid-cols-2 gap-1">
                    <NumInput
                      value={entity.p3.x}
                      precision={precision}
                      onCommit={(x) => patchDim({ p3: { ...entity.p3!, x } })}
                    />
                    <NumInput
                      value={entity.p3.y}
                      precision={precision}
                      onCommit={(y) => patchDim({ p3: { ...entity.p3!, y } })}
                    />
                  </div>
                </PropRow>
              )}
              <PropRow label="Text Pos X/Y">
                <div className="grid grid-cols-2 gap-1">
                  <NumInput
                    value={entity.textPos.x}
                    precision={precision}
                    onCommit={(x) => patchDim({ textPos: { ...entity.textPos, x } })}
                  />
                  <NumInput
                    value={entity.textPos.y}
                    precision={precision}
                    onCommit={(y) => patchDim({ textPos: { ...entity.textPos, y } })}
                  />
                </div>
              </PropRow>
            </div>
          </div>
        );
      })()}

      <div className="pt-1.5 mt-1 border-t border-[#2f3643] space-y-1 text-[11px]">
        {summary.length !== undefined && (
          <div className="flex justify-between text-[#94a3b8] gap-2">
            <span>Length / Perim.</span>
            <span className="text-[#38bdf8] font-mono-cad tabular-nums text-right">
              {formatDualLength(summary.length, settings)}
            </span>
          </div>
        )}
        {summary.area !== undefined && (
          <div className="flex justify-between text-[#94a3b8] gap-2">
            <span>Area</span>
            <span className="text-[#4ade80] font-mono-cad tabular-nums text-right">
              {formatDualArea(summary.area, settings)}
            </span>
          </div>
        )}
        {summary.angleDeg !== undefined && (
          <div className="flex justify-between text-[#94a3b8] gap-2">
            <span>Angle / Rotation</span>
            <span className="text-[#facc15] font-mono-cad tabular-nums text-right">
              {formatAngleValue(summary.angleDeg, settings)}
            </span>
          </div>
        )}
        {summary.width !== undefined && summary.height !== undefined && (
          <div className="flex justify-between text-[#94a3b8] gap-2">
            <span>Bounds (W × H)</span>
            <span className="text-[#e2e8f0] font-mono-cad tabular-nums text-right">
              {formatLinearValue(summary.width, { ...settings, includeUnitSuffix: false })} ×{' '}
              {formatLinearValue(summary.height, { ...settings, includeUnitSuffix: false })} {units !== 'unitless' ? getUnitDefinition(units).shortLabel : ''}
            </span>
          </div>
        )}
        {summary.centerPoint && (
          <div className="flex justify-between text-[#94a3b8] text-[10px]">
            <span>Center (X, Y)</span>
            <span className="text-[#cbd5e1] font-mono-cad tabular-nums">
              ({summary.centerPoint.x.toFixed(precision)}, {summary.centerPoint.y.toFixed(precision)})
            </span>
          </div>
        )}
        {summary.startPoint && (
          <div className="flex justify-between text-[#94a3b8] text-[10px]">
            <span>Start (X, Y)</span>
            <span className="text-[#cbd5e1] font-mono-cad tabular-nums">
              ({summary.startPoint.x.toFixed(precision)}, {summary.startPoint.y.toFixed(precision)})
            </span>
          </div>
        )}
        {summary.endPoint && (
          <div className="flex justify-between text-[#94a3b8] text-[10px]">
            <span>End (X, Y)</span>
            <span className="text-[#cbd5e1] font-mono-cad tabular-nums">
              ({summary.endPoint.x.toFixed(precision)}, {summary.endPoint.y.toFixed(precision)})
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
