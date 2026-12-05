import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  add,
  arcAnglesFrom3Points,
  breakEntityAtPoint,
  closestPointOnSegment,
  createDefaultHatch,
  createId,
  degToRad,
  detectClosedLoopsFromEntities,
  dist,
  entityInsideBox,
  entityIntersectsBox,
  explodeEntity,
  extendArcToBoundary,
  extendLineToBoundary,
  filletLines,
  findSmallestEnclosingBoundary,
  flattenBlockPrimitives,
  chamferLines,
  formatDimensionText,
  getDimensionGeometry,
  getDocumentBBox,
  getEntityBBox,
  getEntityGrips,
  getPolygonVertices,
  getRectVertices,
  getSelectionGeometricSummary,
  hitTestEntities,
  joinEntitiesWithReport,
  lengthenEntityByDelta,
  midpoint,
  mirrorEntity,
  offsetEntity,
  polarPoint,
  polygonShoelaceArea,
  radToDeg,
  rotateEntity,
  rotatePoint,
  scaleEntity,
  scaleVec,
  screenToWorld,
  stretchEntity,
  sub,
  syncAssociativeDimensions,
  translateEntity,
  trimArcAtPick,
  trimCircleAtPick,
  trimLineAtPick,
  trimPolylineAtPick,
  trimXLineOrRayAtPick,
  updateEntityGrip,
  worldToScreen,
  normalize,
  perp,
  dot,
  transformEntityForBlock,
} from './engine/math';
import {
  Plus,
  FilePlus,
  X,
  Eye,
  Edit3,
  Search,
  LocateFixed,
  Palette,
  Ruler,
  Maximize2,
  Layers,
  ChevronUp,
  ChevronDown,
  Copy,
  Check,
} from 'lucide-react';
import { resolveSnapPoint } from './engine/snapping';
import { renderCadViewport } from './engine/renderer';
import {
  createBlankDwgDocument,
  createBlankMetricDocument,
  createBuildingPlanDocument,
  createMechanicalFlangeDocument,
  createRailwayLayoutDocument,
} from './engine/templates';
import {
  exportToDxf,
  importFromDxf,
  parseNativeDocument,
  serializeNativeDocument,
  type DxfConversionReport,
} from './engine/dxf';
import {
  convertDwgToDxf,
  importDxfViaLibreDwg,
  importFromDwg,
  isBinaryDxf,
} from './engine/dwg';
import {
  exportToSvg,
  importFromSvg,
  renderDocumentToPngBlob,
} from './engine/svgExchange';
import {
  deleteRecentFile,
  listRecentFiles,
  loadAutoRecoverySnapshot,
  loadRecentFile,
  loadWorkspaceState,
  saveAutoRecoverySnapshot,
  saveRecentFile,
  saveWorkspaceState,
} from './engine/storage';
import {
  convertDocumentUnits,
  formatAngleValue,
  formatDualArea,
  formatDualLength,
  formatLinearValue,
  getUnitDefinition,
} from './engine/units';
import { getCommandCursorSpec, getCommandDefinition, parseCoordinateInput, resolveCommandInput } from './engine/commands';
import type { CadCommandId } from './engine/commands';
import type {
  AssociativeRef,
  BBox,
  CadEntity,
  DimensionEntity,
  DrawingDocument,
  HatchPatternName,
  LineEntity,
  Point2D,
  SnapResult,
  ViewportCamera,
} from './engine/types';
import { TopChrome, type WorkspacePlatformMode } from './components/TopChrome';
import {
  DIMENSION_TOOLS,
  DRAW_TOOLS,
  HorizontalToolbarStrip,
  MODIFY_TOOLS,
  VerticalToolbarColumn,
} from './components/VerticalToolbars';
import {
  getDefaultToolbarConfig,
  loadToolbarConfig,
  saveToolbarConfig,
  type SingleToolbarConfig,
  type ToolbarId,
  type WorkspaceToolbarConfig,
} from './engine/toolbarConfig';
import { RightPanels, type RightPanelTab } from './components/RightPanels';
import { CommandAndStatus, type CommandLogEntry } from './components/CommandAndStatus';
import {
  AboutModal,
  DimStyleModal,
  DrawingUnitsModal,
  DwgCompatibilityModal,
  PrintPlotModal,
  SaveAsModal,
  TemplatesModal,
  ToolGuideModal,
  ToolbarCustomizeModal,
  WorkspaceSettingsModal,
  type ActiveModalType,
  type ApplyUnitSystemPayload,
  type SaveAsFormat,
} from './components/CadModals';
import { MobileBottomDock, type MobileSheetMode } from './components/MobileDrawer';

interface ActiveCommandSession {
  id: CadCommandId;
  step: number;
  points: Point2D[];
  refs: Array<{ entityId: string; gripIndex: number } | null>;
  selectedIdsAtStart: string[];
  numericParam: number;
  numericParam2: number;
  textParam: string;
  targetEntityIds: string[];
  pickPoints?: Point2D[];
  compoundSegIndices?: number[];
}

interface DrawingTab {
  id: string;
  doc: DrawingDocument;
  undoStack: DrawingDocument[];
  redoStack: DrawingDocument[];
  isDirty: boolean;
  camera: ViewportCamera;
  selectedIds: string[];
}

const MAX_UNDO = 40;
const FASTVIEW_BG_CYCLE = ['#000000', '#1e2430', '#f8fafc'] as const;
const PICKBOX_SVG_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Crect x='5' y='5' width='14' height='14' fill='none' stroke='%2338bdf8' stroke-width='2'/%3E%3Crect x='11' y='11' width='2' height='2' fill='%23ffffff'/%3E%3C/svg%3E") 12 12, crosshair`;

const SELECTION_STEP_COMMANDS: ReadonlySet<CadCommandId> = new Set([
  'MOVE',
  'COPY',
  'ROTATE',
  'SCALE',
  'MIRROR',
  'ALIGN',
  'BLOCK',
  'JOIN',
  'ARRAY',
]);

const PICK_TARGET_COMMANDS: ReadonlySet<CadCommandId> = new Set([
  'TRIM',
  'EXTEND',
  'FILLET',
  'CHAMFER',
  'BREAK',
  'LENGTHEN',
  'OFFSET',
  'ERASE',
  'EXPLODE',
  'TEXTEDIT',
  'SELECTSIMILAR',
  'DIMRADIUS',
  'DIMDIAMETER',
  'DIMARC',
]);

function isSelectionPhase(cmd: ActiveCommandSession | null): boolean {
  return Boolean(cmd && cmd.step === 0 && SELECTION_STEP_COMMANDS.has(cmd.id));
}

function isModelDraftingCommand(cmdId: CadCommandId): boolean {
  return ![
    'SELECT',
    'SELECTSIMILAR',
    'PAN',
    'ZOOM_IN',
    'ZOOM_OUT',
    'ZOOM_EXTENTS',
    'ZOOM_WINDOW',
    'UNDO',
    'REDO',
    'LAYER',
    'PROPERTIES',
    'DIMSTYLE',
    'NEW',
    'OPEN',
    'SAVE',
    'SAVEAS',
    'PRINT',
    'DXFOUT',
    'SVGOUT',
    'PNGOUT',
    'DWG',
    'ID',
    'FIND',
  ].includes(cmdId);
}

class CadErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err?.message || 'Unexpected CAD workspace error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full bg-[#171a21] text-[#e2e8f0] p-6 text-center gap-3">
          <div className="text-sm font-bold text-[#f87171]">CAD MASTER Workspace Recovery</div>
          <div className="text-xs text-[#94a3b8] max-w-md">{this.state.message}</div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-4 py-2 rounded bg-[#38bdf8] text-[#0f172a] text-xs font-semibold"
          >
            Resume Workspace
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <CadErrorBoundary>
      <CadMasterApp />
    </CadErrorBoundary>
  );
}

function CadMasterApp() {
  const initialSampleDoc = useMemo(() => createBuildingPlanDocument(), []);
  const bootWorkspace = useMemo(() => loadWorkspaceState(), []);
  const initialTabs: DrawingTab[] = useMemo(() => {
    if (bootWorkspace && bootWorkspace.tabs.length > 0) {
      return bootWorkspace.tabs.map((t) => ({
        id: t.id,
        doc: t.doc,
        undoStack: [],
        redoStack: [],
        isDirty: Boolean(t.isDirty),
        camera: t.camera || { panX: 160, panY: 560, zoom: 0.055 },
        selectedIds: [],
      }));
    }
    return [
      {
        id: 'tab_initial',
        doc: initialSampleDoc,
        undoStack: [],
        redoStack: [],
        isDirty: false,
        camera: { panX: 160, panY: 560, zoom: 0.055 },
        selectedIds: [],
      },
    ];
  }, [bootWorkspace, initialSampleDoc]);
  const initialActiveTab = useMemo(
    () => initialTabs.find((t) => t.id === bootWorkspace?.activeTabId) || initialTabs[0],
    [bootWorkspace, initialTabs]
  );

  const [tabs, setTabs] = useState<DrawingTab[]>(initialTabs);
  const [activeTabId, setActiveTabId] = useState<string>(initialActiveTab.id);
  const [doc, setDoc] = useState<DrawingDocument>(initialActiveTab.doc);
  const [undoStack, setUndoStack] = useState<DrawingDocument[]>([]);
  const [redoStack, setRedoStack] = useState<DrawingDocument[]>([]);
  const [isDirty, setIsDirty] = useState<boolean>(initialActiveTab.isDirty);

  const [camera, setCamera] = useState<ViewportCamera>(initialActiveTab.camera);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const [activeCommand, setActiveCommand] = useState<ActiveCommandSession | null>(null);
  const [lastCommandId, setLastCommandId] = useState<CadCommandId>('LINE');
  const [lastLinearDim, setLastLinearDim] = useState<DimensionEntity | null>(null);
  const [clipboard, setClipboard] = useState<CadEntity[]>([]);

  const [cursorScreen, setCursorScreen] = useState<Point2D | null>(null);
  const [cursorWorld, setCursorWorld] = useState<Point2D>({ x: 0, y: 0 });
  const [snapResult, setSnapResult] = useState<SnapResult | null>(null);
  const [selectionBox, setSelectionBox] = useState<{ startScreen: Point2D; currentScreen: Point2D } | null>(null);
  const [hotGrip, setHotGrip] = useState<{ entityId: string; gripIndex: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const [rightTab, setRightTab] = useState<RightPanelTab>('layers');
  const [showRightPanels, setShowRightPanels] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [workspaceMode, setWorkspaceMode] = useState<'edit' | 'fastview'>('edit');
  const [findBarOpen, setFindBarOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatchIndex, setFindMatchIndex] = useState(0);
  const [searchHighlightWorld, setSearchHighlightWorld] = useState<Point2D | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [toolbarConfig, setToolbarConfig] = useState<WorkspaceToolbarConfig>(() => loadToolbarConfig());
  const [toolbarCustomizeTab, setToolbarCustomizeTab] = useState<ToolbarId>('draw');
  const [textModalPrompt, setTextModalPrompt] = useState<{
    title: string;
    defaultVal: string;
    hint?: string;
    onConfirm: (val: string) => void;
  } | null>(null);
  const [arrayModalOpen, setArrayModalOpen] = useState(false);

  const [platformMode, setPlatformMode] = useState<WorkspacePlatformMode>('auto');
  const [windowWidth, setWindowWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  const [mobileSheet, setMobileSheet] = useState<MobileSheetMode>(null);
  const [touchCrosshairMode, setTouchCrosshairMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return navigator.maxTouchPoints > 0 || Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  });
  const [touchAnchorScreen, setTouchAnchorScreen] = useState<Point2D | null>(null);
  const [importingLabel, setImportingLabel] = useState<string | null>(null);
  const [touchBoxSelectMode, setTouchBoxSelectMode] = useState(false);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [showHudGuide, setShowHudGuide] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [measureResult, setMeasureResult] = useState<{
    title: string;
    metrics: Array<{ label: string; value: string }>;
    copyText: string;
  } | null>(null);
  const [measureCopied, setMeasureCopied] = useState(false);

  const [recoveryDoc, setRecoveryDoc] = useState<DrawingDocument | null>(null);
  const [saveToast, setSaveToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  const [recentRefresh, setRecentRefresh] = useState(0);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [logs, setLogs] = useState<CommandLogEntry[]>([
    { id: 'init1', text: 'CAD MASTER 2D Precision Engine ready. Loaded Building_Plan.cadmaster.', kind: 'info' },
    { id: 'init2', text: 'Click New .DWG (Ctrl+N) to start drafting a .DWG file directly in Model Space, or open any .DWG/.DXF in FastView.', kind: 'info' },
  ]);

  const docRef = useRef<DrawingDocument>(doc);
  docRef.current = doc;
  const tabsRef = useRef<DrawingTab[]>(tabs);
  tabsRef.current = tabs;
  const undoStackRef = useRef<DrawingDocument[]>(undoStack);
  undoStackRef.current = undoStack;
  const redoStackRef = useRef<DrawingDocument[]>(redoStack);
  redoStackRef.current = redoStack;
  const isDirtyRef = useRef<boolean>(isDirty);
  isDirtyRef.current = isDirty;
  const cameraRef = useRef<ViewportCamera>(camera);
  cameraRef.current = camera;
  const selectedIdsRef = useRef<Set<string>>(selectedIds);
  selectedIdsRef.current = selectedIds;
  const activeTabIdRef = useRef<string>(activeTabId);
  activeTabIdRef.current = activeTabId;
  const dwgCounterRef = useRef<number>(
    initialTabs.reduce((max, t) => {
      const m = /^Drawing(\d+)\.dwg$/i.exec(t.doc.metadata.filename);
      return m ? Math.max(max, Number(m[1]) + 1) : max;
    }, 1)
  );
  const saveToastTimerRef = useRef<number | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dwgConvertInputRef = useRef<HTMLInputElement | null>(null);

  // Pan / Drag / Touch refs
  const panStateRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const gripDragRef = useRef<{ active: boolean; entityId: string; gripIndex: number; snapshotDoc: DrawingDocument } | null>(null);
  const touchStateRef = useRef<{
    pinchDist: number | null;
    lastMid: Point2D | null;
    longPressTimer: number | null;
    moved: boolean;
    wasMultiTouch: boolean;
    longPressTriggered: boolean;
    startScr: Point2D | null;
    lastScr: Point2D | null;
    boxActive: boolean;
  }>({
    pinchDist: null,
    lastMid: null,
    longPressTimer: null,
    moved: false,
    wasMultiTouch: false,
    longPressTriggered: false,
    startScr: null,
    lastScr: null,
    boxActive: false,
  });
  const lastTouchEndAtRef = useRef<number>(0);

  const resolvedPlatform: 'desktop' | 'tablet' | 'phone' = useMemo(() => {
    if (platformMode !== 'auto') return platformMode;
    if (windowWidth < 640) return 'phone';
    if (windowWidth < 1080) return 'tablet';
    return 'desktop';
  }, [platformMode, windowWidth]);

  const appendLog = useCallback((text: string, kind: CommandLogEntry['kind'] = 'info') => {
    setLogs((prev) => [...prev.slice(-80), { id: createId('log'), text, kind }]);
  }, []);

  const showSaveToast = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setSaveToast({ message, kind });
    if (saveToastTimerRef.current !== null) {
      window.clearTimeout(saveToastTimerRef.current);
    }
    saveToastTimerRef.current = window.setTimeout(() => {
      setSaveToast(null);
      saveToastTimerRef.current = null;
    }, 3600);
  }, []);

  const persistWorkspaceNow = useCallback((overrideTabs?: DrawingTab[], overrideActiveId?: string) => {
    const sourceTabs = overrideTabs || tabsRef.current;
    const currentId = overrideActiveId || activeTabIdRef.current;
    const mergedTabs = sourceTabs.map((t) =>
      t.id === activeTabIdRef.current
        ? {
            ...t,
            doc: docRef.current,
            isDirty: isDirtyRef.current,
            camera: cameraRef.current,
          }
        : t
    );
    return saveWorkspaceState({
      activeTabId: currentId,
      tabs: mergedTabs.map((t) => ({
        id: t.id,
        doc: t.doc,
        isDirty: t.isDirty,
        camera: t.camera,
      })),
      savedAt: new Date().toISOString(),
    });
  }, []);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    saveToolbarConfig(toolbarConfig);
  }, [toolbarConfig]);

  const openCustomizeToolbar = useCallback((id: ToolbarId) => {
    setToolbarCustomizeTab(id);
    setActiveModal('toolbar_customize');
  }, []);

  const updateSingleToolbarConfig = useCallback((id: ToolbarId, next: SingleToolbarConfig) => {
    setToolbarConfig((prev) => ({ ...prev, [id]: next }));
  }, []);

  // Check crash recovery snapshot only if workspace state was not already restored
  useEffect(() => {
    if (bootWorkspace) return;
    const snap = loadAutoRecoverySnapshot();
    if (snap && snap.entities.length > 0 && snap.metadata.filename !== 'Building_Plan.cadmaster') {
      setRecoveryDoc(snap);
    }
  }, [bootWorkspace]);

  // Periodic Autosave every 15s + persist workspace tabs cleanly
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (isDirty) {
        saveAutoRecoverySnapshot(docRef.current);
        persistWorkspaceNow();
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [isDirty, persistWorkspaceNow]);

  // Debounced workspace tab persistence whenever document, camera, or open tabs change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistWorkspaceNow();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [tabs, activeTabId, doc, isDirty, camera, persistWorkspaceNow]);

  // Flush workspace state to localStorage before page reload / close
  useEffect(() => {
    const flush = () => {
      persistWorkspaceNow();
      if (isDirtyRef.current) {
        saveAutoRecoverySnapshot(docRef.current);
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      if (saveToastTimerRef.current !== null) {
        window.clearTimeout(saveToastTimerRef.current);
      }
    };
  }, [persistWorkspaceNow]);

  // Keep active drawing tab's filename, entity count & dirty badge synced live
  useEffect(() => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, doc, isDirty, camera } : t))
    );
  }, [activeTabId, doc, isDirty, camera]);

  const snapshotCurrentTabIntoTabs = useCallback(
    (list: DrawingTab[]): DrawingTab[] =>
      list.map((t) =>
        t.id === activeTabIdRef.current
          ? {
              ...t,
              doc: docRef.current,
              undoStack: undoStackRef.current,
              redoStack: redoStackRef.current,
              isDirty: isDirtyRef.current,
              camera: cameraRef.current,
              selectedIds: Array.from(selectedIdsRef.current),
            }
          : t
      ),
    []
  );

  const restoreTabState = useCallback((target: DrawingTab) => {
    docRef.current = target.doc;
    undoStackRef.current = target.undoStack;
    redoStackRef.current = target.redoStack;
    isDirtyRef.current = target.isDirty;
    activeTabIdRef.current = target.id;
    setActiveTabId(target.id);
    setDoc(target.doc);
    setUndoStack(target.undoStack);
    setRedoStack(target.redoStack);
    setIsDirty(target.isDirty);
    setCamera(target.camera);
    setSelectedIds(new Set(target.selectedIds));
    setActiveCommand(null);
    setSearchHighlightWorld(null);
  }, []);

  const switchToTab = useCallback(
    (targetId: string) => {
      if (targetId === activeTabIdRef.current) return;
      setTabs((prev) => {
        const saved = snapshotCurrentTabIntoTabs(prev);
        const found = saved.find((t) => t.id === targetId);
        if (found) {
          restoreTabState(found);
        }
        return saved;
      });
    },
    [restoreTabState, snapshotCurrentTabIntoTabs]
  );

  const createNewDwgTab = useCallback(
    (customFilename?: string) => {
      const nextNum = dwgCounterRef.current++;
      const filename = customFilename || `Drawing${nextNum}.dwg`;
      const newDoc = createBlankDwgDocument(filename);
      const rect = containerRef.current?.getBoundingClientRect();
      const freshCamera: ViewportCamera = rect && rect.width > 0 && rect.height > 0
        ? { panX: rect.width / 2, panY: rect.height / 2, zoom: 0.25 }
        : { panX: 420, panY: 320, zoom: 0.25 };
      const newTab: DrawingTab = {
        id: createId('tab'),
        doc: newDoc,
        undoStack: [],
        redoStack: [],
        isDirty: false,
        camera: freshCamera,
        selectedIds: [],
      };
      setTabs((prev) => [...snapshotCurrentTabIntoTabs(prev), newTab]);
      restoreTabState(newTab);
      setWorkspaceMode('edit');
      setFindBarOpen(false);
      setMobileSheet(null);
      appendLog(
        `Created ${filename} directly in Model Space — ready for precision drafting.`,
        'info'
      );
    },
    [appendLog, restoreTabState, snapshotCurrentTabIntoTabs]
  );

  const closeTab = useCallback(
    (targetId: string) => {
      const currentTabs = snapshotCurrentTabIntoTabs(tabs);
      if (currentTabs.length <= 1) {
        const nextNum = dwgCounterRef.current++;
        const filename = `Drawing${nextNum}.dwg`;
        const freshDoc = createBlankDwgDocument(filename);
        const rect = containerRef.current?.getBoundingClientRect();
        const freshCamera: ViewportCamera = rect && rect.width > 0 && rect.height > 0
          ? { panX: rect.width / 2, panY: rect.height / 2, zoom: 0.25 }
          : { panX: 420, panY: 320, zoom: 0.25 };
        const replacement: DrawingTab = {
          id: createId('tab'),
          doc: freshDoc,
          undoStack: [],
          redoStack: [],
          isDirty: false,
          camera: freshCamera,
          selectedIds: [],
        };
        setTabs([replacement]);
        restoreTabState(replacement);
        setWorkspaceMode('edit');
        appendLog(`Opened fresh ${filename} in Model Space.`, 'info');
        return;
      }
      const idx = currentTabs.findIndex((t) => t.id === targetId);
      const remaining = currentTabs.filter((t) => t.id !== targetId);
      setTabs(remaining);
      if (targetId === activeTabIdRef.current && remaining.length > 0) {
        const nextActive = remaining[Math.max(0, Math.min(idx, remaining.length - 1))];
        restoreTabState(nextActive);
      }
    },
    [appendLog, restoreTabState, snapshotCurrentTabIntoTabs, tabs]
  );

  const updateDocument = useCallback(
    (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo = true) => {
      const prev = docRef.current;
      const nextRaw = updater(prev);
      const next: DrawingDocument = {
        ...nextRaw,
        entities: syncAssociativeDimensions(nextRaw.entities),
      };
      docRef.current = next;
      setDoc(next);
      setIsDirty(true);
      if (recordUndo) {
        const nextUndo = [...undoStackRef.current.slice(-(MAX_UNDO - 1)), prev];
        undoStackRef.current = nextUndo;
        redoStackRef.current = [];
        setUndoStack(nextUndo);
        setRedoStack([]);
      }
    },
    []
  );

  const handleApplyUnitSystem = useCallback(
    (payload: ApplyUnitSystemPayload) => {
      const current = docRef.current;
      const fromUnit = current.settings.units || 'mm';
      const result = convertDocumentUnits(current, payload.targetUnit, {
        scaleGeometry: payload.scaleGeometry,
        scaleAnnotationStyles: payload.scaleAnnotationStyles,
        rescaleGridAndSnap: payload.rescaleGridAndSnap,
        settingsPatch: payload.settingsPatch,
      });
      const recordUndo =
        (payload.scaleGeometry || payload.scaleAnnotationStyles) &&
        Math.abs(result.scaleFactor - 1) > 1e-12;
      updateDocument(() => result.document, recordUndo);

      if (payload.scaleGeometry && Math.abs(result.scaleFactor - 1) > 1e-12) {
        setCamera((cam) => ({
          ...cam,
          zoom: cam.zoom / result.scaleFactor,
        }));
      }

      const fromDef = getUnitDefinition(fromUnit);
      const toDef = getUnitDefinition(payload.targetUnit);
      if (fromUnit !== payload.targetUnit) {
        appendLog(
          `UNITS: ${fromDef.name} → ${toDef.name} (${payload.settingsPatch.linearUnitFormat || result.document.settings.linearUnitFormat || 'Decimal'})${
            payload.scaleGeometry ? ` · Scaled ${result.entitiesConverted} entity/entities (×${Number(result.scaleFactor.toPrecision(6))})` : ''
          }.`,
          'info'
        );
      } else {
        appendLog(
          `UNITS: Updated formatting to ${toDef.name} (${payload.settingsPatch.linearUnitFormat || 'Decimal'}, ${payload.settingsPatch.angularUnitFormat || 'DecimalDegrees'}).`,
          'info'
        );
      }
    },
    [appendLog, updateDocument]
  );

  const cycleBackgroundColor = useCallback(() => {
    const currentBg = (docRef.current.settings.backgroundColor || '#000000').toLowerCase();
    const curIdx = FASTVIEW_BG_CYCLE.findIndex((c) => c.toLowerCase() === currentBg);
    const nextBg = FASTVIEW_BG_CYCLE[(curIdx + 1) % FASTVIEW_BG_CYCLE.length];
    const nextDoc: DrawingDocument = {
      ...docRef.current,
      settings: { ...docRef.current.settings, backgroundColor: nextBg },
    };
    docRef.current = nextDoc;
    setDoc(nextDoc);
    const label = nextBg === '#f8fafc' ? 'White Paper' : nextBg === '#1e2430' ? 'Midnight Slate' : 'AutoCAD Black';
    appendLog(`Canvas background switched to ${label} (${nextBg}).`, 'info');
  }, [appendLog]);

  const toggleWorkspaceMode = useCallback(() => {
    setWorkspaceMode((prev) => {
      const next = prev === 'fastview' ? 'edit' : 'fastview';
      if (next === 'fastview') {
        setActiveCommand((cur) =>
          cur && isModelDraftingCommand(cur.id) && !['DIST', 'AREA', 'ZOOM_WINDOW'].includes(cur.id)
            ? null
            : cur
        );
        setMobileSheet(null);
        appendLog('Switched to DWG FastView Mode: canvas maximized for viewing, Find & Measure.', 'info');
      } else {
        appendLog('Switched to CAD Edit Mode: full drafting & modify toolbars enabled.', 'info');
      }
      return next;
    });
  }, [appendLog]);

  const handleUndo = useCallback(() => {
    const stack = undoStackRef.current;
    if (stack.length === 0) {
      appendLog('Nothing to undo.', 'info');
      return;
    }
    const prev = stack[stack.length - 1];
    const curr = docRef.current;
    const nextUndo = stack.slice(0, -1);
    const nextRedo = [...redoStackRef.current, curr];
    undoStackRef.current = nextUndo;
    redoStackRef.current = nextRedo;
    docRef.current = prev;
    setUndoStack(nextUndo);
    setRedoStack(nextRedo);
    setDoc(prev);
    setSelectedIds(new Set());
    appendLog('Undo completed.', 'command');
  }, [appendLog]);

  const handleRedo = useCallback(() => {
    const stack = redoStackRef.current;
    if (stack.length === 0) {
      appendLog('Nothing to redo.', 'info');
      return;
    }
    const next = stack[stack.length - 1];
    const curr = docRef.current;
    const nextRedo = stack.slice(0, -1);
    const nextUndo = [...undoStackRef.current, curr];
    redoStackRef.current = nextRedo;
    undoStackRef.current = nextUndo;
    docRef.current = next;
    setRedoStack(nextRedo);
    setUndoStack(nextUndo);
    setDoc(next);
    setSelectedIds(new Set());
    appendLog('Redo completed.', 'command');
  }, [appendLog]);

  const zoomExtents = useCallback(
    (targetDoc?: DrawingDocument) => {
      const container = containerRef.current;
      if (!container) return;
      const d = targetDoc || doc;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const bbox = getDocumentBBox(d.entities, d.blocks);
      if (!bbox) {
        setCamera({ panX: rect.width / 2, panY: rect.height / 2, zoom: 0.25 });
        return;
      }
      const w = Math.max(0.01, bbox.maxX - bbox.minX);
      const h = Math.max(0.01, bbox.maxY - bbox.minY);
      const rightHudPad = rect.width < 640 ? 64 : 72;
      const availW = Math.max(120, rect.width - rightHudPad);
      const rawZoom = Math.min((availW * 0.8) / w, (rect.height * 0.82) / h);
      const zoom = Number.isFinite(rawZoom) && rawZoom > 0 ? Math.max(1e-7, Math.min(10000, rawZoom)) : 0.25;
      const cx = (bbox.minX + bbox.maxX) / 2;
      const cy = (bbox.minY + bbox.maxY) / 2;
      setCamera({
        zoom,
        panX: availW / 2 - cx * zoom,
        panY: rect.height / 2 + cy * zoom,
      });
    },
    [doc]
  );

  // Fit initial Building Plan cleanly on mount
  useEffect(() => {
    const id = window.setTimeout(() => zoomExtents(), 60);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoomByFactor = useCallback((factor: number, anchorScreen?: Point2D) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const anchor = anchorScreen || { x: rect.width / 2, y: rect.height / 2 };
    setCamera((cam) => {
      const newZoom = Math.max(1e-7, Math.min(10000, cam.zoom * factor));
      const ratio = newZoom / cam.zoom;
      return {
        zoom: newZoom,
        panX: anchor.x - (anchor.x - cam.panX) * ratio,
        panY: anchor.y - (anchor.y - cam.panY) * ratio,
      };
    });
  }, []);

  const zoomToEntity = useCallback((ent: CadEntity) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const b = getEntityBBox(ent, doc.blocks);
    const w = Math.max(200, b.maxX - b.minX);
    const h = Math.max(200, b.maxY - b.minY);
    const zoom = Math.min((rect.width * 0.55) / w, (rect.height * 0.55) / h);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    setCamera({
      zoom,
      panX: rect.width / 2 - cx * zoom,
      panY: rect.height / 2 + cy * zoom,
    });
  }, [doc.blocks]);

  const baseEntityProps = useCallback(
    () => ({
      layerId: doc.activeLayerId,
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: 0,
    }),
    [doc.activeLayerId]
  );

  const isLayerLocked = useCallback(
    (layerId: string) => Boolean(doc.layers.find((l) => l.id === layerId)?.locked),
    [doc.layers]
  );

  const visibleEntities = useMemo(() => {
    const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
    return doc.entities.filter((e) => {
      const l = layerMap.get(e.layerId);
      return !l || (l.visible && !l.frozen);
    });
  }, [doc.entities, doc.layers]);

  const selectionHudSummary = useMemo(() => {
    if (selectedIds.size === 0) return null;
    const selectedEnts = doc.entities.filter((e) => selectedIds.has(e.id));
    if (selectedEnts.length === 0) return null;
    return getSelectionGeometricSummary(selectedEnts, doc.blocks);
  }, [doc.blocks, doc.entities, selectedIds]);

  const openBlockPromptForSelection = useCallback(
    (ids: string[]) => {
      const selSet = new Set(ids);
      const chosen = docRef.current.entities.filter((e) => selSet.has(e.id));
      if (chosen.length === 0) {
        appendLog('BLOCK: Select at least one object first.', 'error');
        return;
      }
      setTextModalPrompt({
        title: 'Create Block Definition',
        defaultVal: `BLOCK_${Object.keys(docRef.current.blocks).length + 1}`,
        onConfirm: (name) => {
          const clean = name.trim().toUpperCase().replace(/\s+/g, '_');
          if (!clean) return;
          const bbox = getDocumentBBox(chosen, docRef.current.blocks);
          const basePt = bbox ? { x: bbox.minX, y: bbox.minY } : { x: 0, y: 0 };
          updateDocument((prev) => ({
            ...prev,
            blocks: {
              ...prev.blocks,
              [clean]: { name: clean, basePoint: basePt, entities: chosen, description: 'User-defined block' },
            },
            entities: [
              ...prev.entities.filter((e) => !selSet.has(e.id)),
              {
                ...baseEntityProps(),
                id: createId('blk'),
                type: 'blockref',
                blockName: clean,
                position: basePt,
                scaleX: 1,
                scaleY: 1,
                rotation: 0,
              },
            ],
          }));
          setSelectedIds(new Set());
          appendLog(`Block "${clean}" created from ${chosen.length} objects.`, 'info');
        },
      });
    },
    [appendLog, baseEntityProps, updateDocument]
  );

  const runJoinForIds = useCallback(
    (ids: string[]) => {
      const selSet = new Set(ids);
      const rawSel = docRef.current.entities.filter((e) => selSet.has(e.id) && !isLayerLocked(e.layerId));
      const expanded: CadEntity[] = [];
      const expandedByOrigin = new Map<string, CadEntity[]>();
      for (const ent of rawSel) {
        if (ent.type === 'rect' || ent.type === 'polygon' || ent.type === 'mline') {
          const parts = explodeEntity(ent, docRef.current.blocks);
          expanded.push(...parts);
          expandedByOrigin.set(ent.id, parts);
        } else {
          expanded.push(ent);
          expandedByOrigin.set(ent.id, [ent]);
        }
      }
      const report = joinEntitiesWithReport(expanded, 0.25);
      if (report.created.length > 0) {
        const consumedSet = new Set(report.consumedIds);
        updateDocument((prev) => {
          const nextEntities: CadEntity[] = [];
          for (const e of prev.entities) {
            if (!selSet.has(e.id) || isLayerLocked(e.layerId)) {
              nextEntities.push(e);
              continue;
            }
            const originParts = expandedByOrigin.get(e.id);
            if (!originParts) {
              nextEntities.push(e);
              continue;
            }
            const anyConsumed = originParts.some((p) => consumedSet.has(p.id));
            if (!anyConsumed) {
              nextEntities.push(e);
            } else if (e.type === 'rect' || e.type === 'polygon' || e.type === 'mline') {
              // Preserve untouched edges of a partially-joined compound entity
              for (const p of originParts) {
                if (!consumedSet.has(p.id)) nextEntities.push(p);
              }
            }
          }
          nextEntities.push(...report.created);
          return { ...prev, entities: nextEntities };
        });
        setSelectedIds(new Set(report.created.map((e) => e.id)));
        appendLog(
          `JOIN: Combined ${report.consumedIds.length} segment(s) into ${report.created.length} object(s).`,
          'command'
        );
        return true;
      }
      appendLog('JOIN: Selected lines, polylines, or arcs must share connected endpoints.', 'error');
      return false;
    },
    [appendLog, isLayerLocked, updateDocument]
  );

  const openEditTextForEntity = useCallback(
    (ent: CadEntity) => {
      if (isLayerLocked(ent.layerId)) {
        appendLog('TEXTEDIT: Entity is on a locked layer.', 'error');
        return;
      }
      if (ent.type === 'text' || ent.type === 'mtext') {
        setTextModalPrompt({
          title: ent.type === 'mtext' ? 'Edit Multiline Text' : 'Edit Single-Line Text',
          defaultVal: ent.text,
          hint: 'Press Enter to save changes, Shift+Enter for a new line.',
          onConfirm: (txt) => {
            if (!txt.trim()) return;
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((item) =>
                  item.id === ent.id ? { ...item, text: txt } : item
                ),
              }),
              true
            );
            appendLog(`Updated ${ent.type.toUpperCase()} contents.`, 'info');
          },
        });
        return;
      }
      if (ent.type === 'leader') {
        setTextModalPrompt({
          title: 'Edit Leader Callout Text',
          defaultVal: ent.text,
          hint: 'Press Enter to update callout text.',
          onConfirm: (txt) => {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((item) =>
                  item.id === ent.id ? { ...item, text: txt } : item
                ),
              }),
              true
            );
            appendLog('Updated LEADER callout text.', 'info');
          },
        });
        return;
      }
      if (ent.type === 'dimension') {
        setTextModalPrompt({
          title: 'Edit Dimension Value / Text',
          defaultVal: ent.overrideText || '',
          hint: 'Type a custom value (e.g. 2400 mm), or leave blank / <> to restore automatic measurement.',
          onConfirm: (txt) => {
            const clean = txt.trim() === '<>' ? '' : txt.trim();
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((item) =>
                  item.id === ent.id && item.type === 'dimension'
                    ? { ...item, overrideText: clean }
                    : item
                ),
              }),
              true
            );
            appendLog(
              clean ? `Dimension text set to "${clean}".` : 'Dimension restored to automatic measurement.',
              'info'
            );
          },
        });
      }
    },
    [appendLog, isLayerLocked, updateDocument]
  );

  const saveDocumentAs = useCallback(
    (format: SaveAsFormat, baseName: string, options?: { background?: 'dark' | 'light' }) => {
      const currentDoc = docRef.current;
      const cleanBase = baseName.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Drawing';
      const triggerDownload = (blob: Blob, filename: string) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      };

      if (format === 'pdf') {
        setActiveModal('print');
        return;
      }

      if (format === 'local') {
        const lowerCurrent = currentDoc.metadata.filename.toLowerCase();
        const hasDwgExt = /\.dwg$/i.test(cleanBase);
        const hasNativeExt = /\.cadmaster$/i.test(cleanBase);
        const ext = hasDwgExt
          ? '.dwg'
          : hasNativeExt
            ? '.cadmaster'
            : lowerCurrent.endsWith('.dwg')
              ? '.dwg'
              : '.cadmaster';
        const strippedBase = cleanBase.replace(/\.(dwg|cadmaster)$/i, '') || 'Drawing';
        const nextFilename = `${strippedBase}${ext}`;
        const nextDoc: DrawingDocument = {
          ...currentDoc,
          metadata: { ...currentDoc.metadata, filename: nextFilename },
        };
        const saveRes = saveRecentFile(nextDoc);
        if (!saveRes.ok) {
          const errMsg = saveRes.error || 'Failed to save drawing to browser local storage.';
          showSaveToast(errMsg, 'error');
          appendLog(errMsg, 'error');
          return;
        }
        saveAutoRecoverySnapshot(nextDoc);
        docRef.current = nextDoc;
        isDirtyRef.current = false;
        setDoc(nextDoc);
        setIsDirty(false);
        setRecentRefresh((n) => n + 1);
        const updatedTabs = tabsRef.current.map((t) =>
          t.id === activeTabIdRef.current ? { ...t, doc: nextDoc, isDirty: false } : t
        );
        persistWorkspaceNow(updatedTabs, activeTabIdRef.current);
        showSaveToast(`Saved "${nextFilename}" to browser local storage.`, 'success');
        appendLog(`Saved ${nextFilename} to local storage.`, 'info');
        return;
      }

      if (format === 'dxf') {
        const nextFilename = `${cleanBase}.dxf`;
        const nextDoc: DrawingDocument = {
          ...currentDoc,
          metadata: { ...currentDoc.metadata, filename: nextFilename },
        };
        const report = exportToDxf(nextDoc);
        if (report.dxfText) {
          triggerDownload(new Blob([report.dxfText], { type: 'application/dxf' }), nextFilename);
          const saveRes = saveRecentFile(nextDoc);
          saveAutoRecoverySnapshot(nextDoc);
          docRef.current = nextDoc;
          isDirtyRef.current = false;
          setDoc(nextDoc);
          setIsDirty(false);
          setRecentRefresh((n) => n + 1);
          const updatedTabs = tabsRef.current.map((t) =>
            t.id === activeTabIdRef.current ? { ...t, doc: nextDoc, isDirty: false } : t
          );
          persistWorkspaceNow(updatedTabs, activeTabIdRef.current);
          if (!saveRes.ok) {
            showSaveToast(`Downloaded ${nextFilename}, but local storage failed: ${saveRes.error}`, 'error');
          } else {
            showSaveToast(`Saved "${nextFilename}" & synced to local storage.`, 'success');
          }
          appendLog(`Saved ${nextFilename} (${report.importedEntities} entities).`, 'info');
        }
        return;
      }

      if (format === 'cadmaster') {
        const nextFilename = `${cleanBase}.cadmaster`;
        const nextDoc: DrawingDocument = {
          ...currentDoc,
          metadata: { ...currentDoc.metadata, filename: nextFilename },
        };
        const json = serializeNativeDocument(nextDoc);
        triggerDownload(new Blob([json], { type: 'application/json' }), nextFilename);
        const saveRes = saveRecentFile(nextDoc);
        saveAutoRecoverySnapshot(nextDoc);
        docRef.current = nextDoc;
        isDirtyRef.current = false;
        setDoc(nextDoc);
        setIsDirty(false);
        setRecentRefresh((n) => n + 1);
        const updatedTabs = tabsRef.current.map((t) =>
          t.id === activeTabIdRef.current ? { ...t, doc: nextDoc, isDirty: false } : t
        );
        persistWorkspaceNow(updatedTabs, activeTabIdRef.current);
        if (!saveRes.ok) {
          showSaveToast(`Downloaded ${nextFilename}, but local storage failed: ${saveRes.error}`, 'error');
        } else {
          showSaveToast(`Saved "${nextFilename}" & synced to local storage.`, 'success');
        }
        appendLog(`Saved ${nextFilename}`, 'info');
        return;
      }

      if (format === 'svg') {
        const nextFilename = `${cleanBase}.svg`;
        const { svgText, exportedEntities } = exportToSvg(currentDoc, {
          background: options?.background || 'dark',
        });
        triggerDownload(new Blob([svgText], { type: 'image/svg+xml' }), nextFilename);
        showSaveToast(`Exported ${nextFilename}.`, 'success');
        appendLog(`Exported ${nextFilename} (${exportedEntities} entities).`, 'info');
        return;
      }

      if (format === 'png') {
        const nextFilename = `${cleanBase}.png`;
        renderDocumentToPngBlob(currentDoc, {
          width: 2400,
          height: 1600,
          background: options?.background || 'dark',
        })
          .then((blob) => {
            triggerDownload(blob, nextFilename);
            showSaveToast(`Exported ${nextFilename}.`, 'success');
            appendLog(`Exported ${nextFilename} (2400x1600 PNG).`, 'info');
          })
          .catch((err) => {
            showSaveToast(`PNG export failed: ${(err as Error).message}`, 'error');
            appendLog(`PNG export failed: ${(err as Error).message}`, 'error');
          });
      }
    },
    [appendLog, persistWorkspaceNow, showSaveToast]
  );

  const startCommand = useCallback(
    (cmdId: CadCommandId) => {
      setContextMenu(null);
      const currentDoc = docRef.current;

      // Auto-switch from Paper Space to Model Space when activating drafting commands
      const activeLay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      if (activeLay && !activeLay.isModel && isModelDraftingCommand(cmdId)) {
        updateDocument((prev) => ({ ...prev, activeLayoutId: 'model' }), false);
        appendLog('Switched to Model Space for drafting.', 'info');
      }

      // Immediate commands (no multi-step canvas state needed)
      if (cmdId === 'SELECT') {
        setActiveCommand(null);
        return;
      }
      if (cmdId === 'SELECTSIMILAR') {
        if (selectedIds.size > 0) {
          const seed = visibleEntities.filter((e) => selectedIds.has(e.id));
          const signatures = new Set(seed.map((e) => `${e.type}::${e.layerId}`));
          const matched = visibleEntities.filter((e) => signatures.has(`${e.type}::${e.layerId}`));
          setSelectedIds(new Set(matched.map((e) => e.id)));
          setRightTab('properties');
          setShowRightPanels(true);
          appendLog(`SELECTSIMILAR: Selected ${matched.length} similar object(s).`, 'command');
          return;
        }
        setLastCommandId('SELECTSIMILAR');
        setActiveCommand({
          id: 'SELECTSIMILAR',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('SELECTSIMILAR: Click any object to select all objects of the same type & layer.', 'command');
        return;
      }
      if (cmdId === 'AREA' && selectedIds.size > 0) {
        const chosen = currentDoc.entities.filter((e) => selectedIds.has(e.id));
        const selGeo = getSelectionGeometricSummary(chosen, currentDoc.blocks);
        if (selGeo.closedLoops.length > 0 || selGeo.directArea > 0) {
          const loopArea = selGeo.closedLoops.reduce((acc, l) => acc + l.area, 0);
          const totalArea = selGeo.directArea + loopArea;
          const totalPerim =
            selGeo.closedLoops.length > 0
              ? selGeo.closedLoops.reduce((acc, l) => acc + l.perimeter, 0)
              : selGeo.totalLength;
          setRightTab('properties');
          setShowRightPanels(true);
          appendLog(
            `AREA (${chosen.length} selected): Area = ${formatDualArea(totalArea, currentDoc.settings)} | Perimeter = ${formatDualLength(totalPerim, currentDoc.settings)}.`,
            'info'
          );
          return;
        }
      }
      if (cmdId === 'ZOOM_IN') {
        zoomByFactor(1.25);
        return;
      }
      if (cmdId === 'ZOOM_OUT') {
        zoomByFactor(0.8);
        return;
      }
      if (cmdId === 'ZOOM_EXTENTS') {
        zoomExtents();
        return;
      }
      if (cmdId === 'UNDO') {
        handleUndo();
        return;
      }
      if (cmdId === 'REDO') {
        handleRedo();
        return;
      }
      if (cmdId === 'LAYER') {
        setRightTab('layers');
        setShowRightPanels(true);
        return;
      }
      if (cmdId === 'PROPERTIES') {
        setRightTab('properties');
        setShowRightPanels(true);
        return;
      }
      if (cmdId === 'DIMSTYLE') {
        setActiveModal('dimstyle');
        return;
      }
      if (cmdId === 'UNITS') {
        setActiveModal('units');
        return;
      }
      if (cmdId === 'PRINT') {
        setActiveModal('print');
        return;
      }
      if (workspaceMode === 'fastview' && isModelDraftingCommand(cmdId) && !['DIST', 'AREA', 'ZOOM_WINDOW'].includes(cmdId)) {
        setWorkspaceMode('edit');
        appendLog(`Switched to CAD Edit Mode for ${cmdId}.`, 'info');
      }

      if (cmdId === 'NEW') {
        createNewDwgTab();
        return;
      }
      if (cmdId === 'FIND') {
        setFindBarOpen(true);
        window.setTimeout(() => findInputRef.current?.focus(), 20);
        appendLog('FIND: Type text to locate and zoom directly inside the drawing.', 'command');
        return;
      }
      if (cmdId === 'ID') {
        setLastCommandId('ID');
        setActiveCommand({
          id: 'ID',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('ID: Pick any point or OSNAP target to read X, Y, Z coordinates.', 'command');
        return;
      }
      if (cmdId === 'OPEN') {
        fileInputRef.current?.click();
        return;
      }
      if (cmdId === 'SAVE') {
        const lowerName = currentDoc.metadata.filename.toLowerCase();
        const base = currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing';
        if (lowerName.endsWith('.dwg')) {
          const saveRes = saveRecentFile(currentDoc);
          if (!saveRes.ok) {
            const errMsg = saveRes.error || 'Failed to save drawing to browser local storage.';
            showSaveToast(errMsg, 'error');
            appendLog(errMsg, 'error');
            return;
          }
          saveAutoRecoverySnapshot(currentDoc);
          isDirtyRef.current = false;
          setIsDirty(false);
          setRecentRefresh((n) => n + 1);
          const updatedTabs = tabsRef.current.map((t) =>
            t.id === activeTabIdRef.current ? { ...t, doc: currentDoc, isDirty: false } : t
          );
          persistWorkspaceNow(updatedTabs, activeTabIdRef.current);
          showSaveToast(`Saved "${currentDoc.metadata.filename}" to local storage.`, 'success');
          appendLog(
            `Saved ${currentDoc.metadata.filename} to browser local storage.`,
            'info'
          );
          return;
        }
        if (lowerName.endsWith('.dxf')) {
          saveDocumentAs('dxf', base);
          return;
        }
        saveDocumentAs('cadmaster', base);
        return;
      }
      if (cmdId === 'SAVEAS') {
        setActiveModal('save_as');
        return;
      }
      if (cmdId === 'DXFOUT') {
        saveDocumentAs('dxf', currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing');
        return;
      }
      if (cmdId === 'SVGOUT') {
        saveDocumentAs('svg', currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing', {
          background: 'dark',
        });
        return;
      }
      if (cmdId === 'PNGOUT') {
        saveDocumentAs('png', currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing', {
          background: 'dark',
        });
        return;
      }
      if (cmdId === 'DWG') {
        setActiveModal('dwg_notice');
        return;
      }
      if (cmdId === 'TEXTEDIT') {
        setLastCommandId('TEXTEDIT');
        if (selectedIds.size === 1) {
          const singleId = Array.from(selectedIds)[0];
          const ent = currentDoc.entities.find((e) => e.id === singleId);
          if (ent && (ent.type === 'text' || ent.type === 'mtext' || ent.type === 'leader' || ent.type === 'dimension')) {
            openEditTextForEntity(ent);
            return;
          }
        }
        setActiveCommand({
          id: 'TEXTEDIT',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('TEXTEDIT: Click any text, multiline text, leader, or dimension to edit.', 'command');
        return;
      }

      if (cmdId === 'BLOCK' && selectedIds.size > 0) {
        setLastCommandId('BLOCK');
        openBlockPromptForSelection(Array.from(selectedIds));
        return;
      }

      if (cmdId === 'INSERT') {
        setLastCommandId('INSERT');
        setRightTab('blocks');
        setShowRightPanels(true);
        const firstBlk = Object.keys(currentDoc.blocks)[0] || 'DOOR_900';
        setActiveCommand({
          id: 'INSERT',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 1,
          numericParam2: 0,
          textParam: firstBlk,
          targetEntityIds: [],
        });
        appendLog(`INSERT: Click insertion point for block "${firstBlk}" (or pick another block in Blocks Panel).`, 'command');
        return;
      }

      if (cmdId === 'ERASE' && selectedIds.size > 0) {
        const count = selectedIds.size;
        updateDocument((prev) => ({
          ...prev,
          entities: prev.entities.filter((e) => !selectedIds.has(e.id) || isLayerLocked(e.layerId)),
        }));
        setSelectedIds(new Set());
        appendLog(`ERASE: Removed ${count} object(s).`, 'command');
        setLastCommandId('ERASE');
        return;
      }

      if (cmdId === 'EXPLODE' && selectedIds.size > 0) {
        let explodedCount = 0;
        updateDocument((prev) => {
          const next: CadEntity[] = [];
          for (const e of prev.entities) {
            if (selectedIds.has(e.id) && !isLayerLocked(e.layerId)) {
              const parts = explodeEntity(e, prev.blocks);
              if (parts.length > 1 || (parts.length === 1 && parts[0] !== e)) {
                explodedCount++;
              }
              next.push(...parts);
            } else {
              next.push(e);
            }
          }
          return { ...prev, entities: next };
        });
        setSelectedIds(new Set());
        appendLog(
          explodedCount > 0
            ? `EXPLODE: Exploded ${explodedCount} compound entity/entities.`
            : 'EXPLODE: Selected entities are already primitives.',
          explodedCount > 0 ? 'command' : 'info'
        );
        setLastCommandId('EXPLODE');
        return;
      }

      if (cmdId === 'JOIN' && selectedIds.size >= 2) {
        setLastCommandId('JOIN');
        runJoinForIds(Array.from(selectedIds));
        return;
      }

      if (cmdId === 'ARRAY' && selectedIds.size > 0) {
        setLastCommandId('ARRAY');
        setArrayModalOpen(true);
        return;
      }

      if (cmdId === 'HATCH' && selectedIds.size > 0) {
        const hatches: CadEntity[] = [];
        const selectedEnts = currentDoc.entities.filter((e) => selectedIds.has(e.id));
        for (const ent of selectedEnts) {
          let boundary: Point2D[] = [];
          if (ent.type === 'rect') {
            boundary = getRectVertices(ent);
          } else if (ent.type === 'polygon') {
            boundary = getPolygonVertices(ent);
          } else if ((ent.type === 'polyline' || ent.type === 'mline') && ent.closed && ent.points.length >= 3) {
            boundary = [...ent.points];
          } else if (ent.type === 'circle') {
            for (let i = 0; i < 36; i++) {
              boundary.push(polarPoint(ent.center, ent.radius, (i * Math.PI * 2) / 36));
            }
          } else if (ent.type === 'ellipse') {
            for (let i = 0; i < 36; i++) {
              const a = (i * Math.PI * 2) / 36;
              boundary.push(
                add(
                  ent.center,
                  rotatePoint({ x: ent.rx * Math.cos(a), y: ent.ry * Math.sin(a) }, { x: 0, y: 0 }, ent.rotation)
                )
              );
            }
          }
          if (boundary.length >= 3) {
            hatches.push({
              ...baseEntityProps(),
              id: createId('hatch'),
              type: 'hatch',
              boundary,
              pattern: 'ANSI31',
              scale: 200,
              angle: 45,
            });
          }
        }
        // Also support 3+ separate lines / open polylines forming a closed loop
        if (hatches.length === 0) {
          const closedLoops = detectClosedLoopsFromEntities(selectedEnts);
          for (const loop of closedLoops) {
            if (loop.vertices.length >= 3) {
              hatches.push({
                ...baseEntityProps(),
                id: createId('hatch'),
                type: 'hatch',
                boundary: loop.vertices,
                pattern: 'ANSI31',
                scale: 200,
                angle: 45,
              });
            }
          }
        }
        if (hatches.length > 0) {
          updateDocument((prev) => ({ ...prev, entities: [...prev.entities, ...hatches] }), true);
          appendLog(`HATCH: Created ${hatches.length} pattern hatch(es) from selected boundaries.`, 'info');
          setLastCommandId('HATCH');
          return;
        }
      }

      if (cmdId === 'DIMCONTINUE' || cmdId === 'DIMBASELINE') {
        const fallbackDim =
          lastLinearDim ||
          [...currentDoc.entities]
            .reverse()
            .find((e): e is DimensionEntity => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned')) ||
          null;
        if (!fallbackDim) {
          appendLog(`${cmdId}: Create a Linear or Aligned dimension first.`, 'error');
          return;
        }
        if (!lastLinearDim) setLastLinearDim(fallbackDim);
      }

      // Interactive multi-step commands
      setLastCommandId(cmdId);
      const selArr = Array.from(selectedIds);
      const defaultParam =
        cmdId === 'OFFSET' || cmdId === 'HATCH' || cmdId === 'MLINE'
          ? 200
          : cmdId === 'FILLET' || cmdId === 'CHAMFER'
            ? 150
            : cmdId === 'POLYGON'
              ? 6
              : cmdId === 'LENGTHEN'
                ? 500
                : 0;
      const defaultTextParam =
        cmdId === 'HATCH'
          ? 'ANSI31'
          : cmdId === 'CIRCLE'
            ? 'R'
            : cmdId === 'ARC'
              ? 'CSE'
              : cmdId === 'ALIGN'
                ? 'NOSCALE'
                : '';

      const isTransformNeedingSelection = ['MOVE', 'COPY', 'ROTATE', 'SCALE', 'MIRROR', 'ALIGN'].includes(cmdId);
      const initialStep = isTransformNeedingSelection && selArr.length > 0 ? 1 : 0;

      setActiveCommand({
        id: cmdId,
        step: initialStep,
        points: [],
        refs: [],
        selectedIdsAtStart: selArr,
        numericParam: defaultParam,
        numericParam2: defaultParam,
        textParam: defaultTextParam,
        targetEntityIds: [],
      });
      appendLog(`Command: ${cmdId}`, 'command');
    },
    [
      appendLog,
      baseEntityProps,
      createNewDwgTab,
      handleRedo,
      handleUndo,
      isLayerLocked,
      lastLinearDim,
      openBlockPromptForSelection,
      openEditTextForEntity,
      persistWorkspaceNow,
      runJoinForIds,
      saveDocumentAs,
      selectedIds,
      showSaveToast,
      updateDocument,
      visibleEntities,
      workspaceMode,
      zoomByFactor,
      zoomExtents,
    ]
  );

  // Prompt description for current active command step
  const activePromptInfo = useMemo<{
    prompt: string;
    options?: Array<{ label: string; value: string }>;
  }>(() => {
    if (!activeCommand) return { prompt: '' };
    const c = activeCommand;
    switch (c.id) {
      case 'LINE':
        return c.points.length === 0
          ? { prompt: 'Specify first point:' }
          : {
              prompt: 'Specify next point or [Close/Undo]:',
              options: [
                ...(c.points.length >= 3 ? [{ label: 'Close', value: 'C' }] : []),
                { label: 'Undo', value: 'U' },
                { label: 'Finish', value: '' },
              ],
            };
      case 'PLINE':
      case 'MLINE':
      case 'SPLINE':
        return c.points.length === 0
          ? { prompt: 'Specify start point:' }
          : {
              prompt: 'Specify next vertex:',
              options: [
                ...(c.points.length >= 3 ? [{ label: 'Close', value: 'C' }] : []),
                { label: 'Undo', value: 'U' },
                { label: 'Finish', value: '' },
              ],
            };
      case 'XLINE':
      case 'RAY':
        return c.points.length === 0 ? { prompt: 'Specify origin point:' } : { prompt: 'Specify through point (direction):' };
      case 'CIRCLE':
        return c.points.length === 0
          ? {
              prompt: `Specify center point (${c.textParam === 'D' ? 'Diameter' : 'Radius'} mode):`,
              options: [{ label: c.textParam === 'D' ? 'Switch to Radius' : 'Switch to Diameter', value: 'D' }],
            }
          : {
              prompt:
                c.textParam === 'D'
                  ? 'Specify diameter point (or type diameter):'
                  : 'Specify radius (click or type value, or type D for Diameter):',
              options: [{ label: c.textParam === 'D' ? 'Use Radius' : 'Use Diameter', value: 'D' }],
            };
      case 'ARC':
        if (c.textParam === '3P') {
          if (c.points.length === 0) {
            return {
              prompt: 'Specify start point of 3-point arc:',
              options: [{ label: 'Center-Start-End Mode', value: 'CE' }],
            };
          }
          if (c.points.length === 1) return { prompt: 'Specify second point on arc:' };
          return { prompt: 'Specify end point of arc:' };
        }
        if (c.points.length === 0) {
          return {
            prompt: 'Specify center point of arc (or switch to 3-Point):',
            options: [{ label: '3-Point Mode', value: '3P' }],
          };
        }
        if (c.points.length === 1) return { prompt: 'Specify start point of arc:' };
        return { prompt: 'Specify end angle point:' };
      case 'ELLIPSE':
        if (c.points.length === 0) return { prompt: 'Specify center of ellipse:' };
        if (c.points.length === 1) return { prompt: 'Specify major axis endpoint:' };
        return { prompt: 'Specify minor axis distance:' };
      case 'RECTANG':
        return c.points.length === 0 ? { prompt: 'Specify first corner point:' } : { prompt: 'Specify other corner point:' };
      case 'POLYGON':
        return c.points.length === 0
          ? { prompt: `Number of sides <${c.numericParam}> — Specify center point:` }
          : { prompt: 'Specify radius of circle:' };
      case 'POINT':
        return { prompt: 'Specify point location (ESC or Enter when done):' };
      case 'HATCH':
        return { prompt: 'Click inside a closed rectangle, polygon, circle, ellipse, or polyline:' };
      case 'BOUNDARY':
        return c.points.length === 0
          ? { prompt: 'Click inside a closed shape or pick boundary vertices:' }
          : {
              prompt: 'Specify next boundary vertex:',
              options: [
                ...(c.points.length >= 3 ? [{ label: 'Close & Finish', value: '' }] : []),
                { label: 'Undo', value: 'U' },
              ],
            };
      case 'TEXT':
      case 'MTEXT':
        return { prompt: 'Specify insertion point for text:' };
      case 'BLOCK':
        return {
          prompt: `Select objects for block (${c.selectedIdsAtStart.length} selected), then click Done:`,
          options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
        };
      case 'INSERT':
        return { prompt: `Specify insertion point for block [${c.textParam}]:` };
      case 'MOVE':
      case 'COPY':
        if (c.step === 0)
          return {
            prompt: `Select objects (${c.selectedIdsAtStart.length} selected), then click Done or press Enter:`,
            options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
          };
        if (c.points.length === 0) return { prompt: 'Specify base point:' };
        return {
          prompt: c.id === 'COPY' ? 'Specify second point (Enter to finish):' : 'Specify second point of displacement:',
          options: c.id === 'COPY' ? [{ label: 'Finish', value: '' }] : undefined,
        };
      case 'ROTATE':
        if (c.step === 0)
          return {
            prompt: `Select objects (${c.selectedIdsAtStart.length} selected), then click Done or press Enter:`,
            options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
          };
        if (c.points.length === 0) return { prompt: 'Specify base point:' };
        return { prompt: 'Specify rotation angle (click or type degrees):' };
      case 'SCALE':
        if (c.step === 0)
          return {
            prompt: `Select objects (${c.selectedIdsAtStart.length} selected), then click Done or press Enter:`,
            options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
          };
        if (c.points.length === 0) return { prompt: 'Specify base point:' };
        if (c.points.length === 1) return { prompt: 'Type scale factor (e.g. 2 or 0.5) or click reference point:' };
        return { prompt: 'Specify new target length point (or type target length):' };
      case 'MIRROR':
        if (c.step === 0)
          return {
            prompt: `Select objects (${c.selectedIdsAtStart.length} selected), then click Done or press Enter:`,
            options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
          };
        if (c.points.length === 0) return { prompt: 'Specify first point of mirror line:' };
        return { prompt: 'Specify second point of mirror line:' };
      case 'OFFSET':
        if (c.step === 0) return { prompt: `Specify offset distance <${c.numericParam}> or click object to offset:` };
        return { prompt: 'Specify point on side to offset (ESC to exit):' };
      case 'TRIM':
        return { prompt: 'Click line, arc, circle, ray, xline, or wall segment to trim (Enter/ESC to exit):' };
      case 'EXTEND':
        return { prompt: 'Click near line, arc, or open polyline end to extend to boundary (Enter/ESC to exit):' };
      case 'FILLET':
        return c.targetEntityIds.length === 0
          ? { prompt: `Select first edge (Radius=${c.numericParam}, type number to change):` }
          : { prompt: 'Select second edge to fillet:' };
      case 'CHAMFER':
        return c.targetEntityIds.length === 0
          ? { prompt: `Select first edge (D1=${c.numericParam}, D2=${c.numericParam2}):` }
          : { prompt: 'Select second edge to chamfer:' };
      case 'STRETCH':
        if (c.points.length === 0) return { prompt: 'Specify first corner of stretch window:' };
        if (c.points.length === 1) return { prompt: 'Specify opposite corner of stretch window:' };
        if (c.points.length === 2) return { prompt: 'Specify base point:' };
        return { prompt: 'Specify second point of displacement:' };
      case 'BREAK':
        return { prompt: 'Click line, arc, circle, rect, or polyline at break point:' };
      case 'JOIN':
        return {
          prompt: `Select 2+ connected lines/polylines/arcs (${c.selectedIdsAtStart.length} selected), then click Done:`,
          options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
        };
      case 'EXPLODE':
        return { prompt: 'Click compound object (Block, Polyline, Rect, Hatch, Dim, Polygon) to explode:' };
      case 'ARRAY':
        return {
          prompt: `Select objects for Rectangular Array (${c.selectedIdsAtStart.length} selected), then click Done:`,
          options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
        };
      case 'ALIGN':
        if (c.step === 0)
          return {
            prompt: `Select objects to align (${c.selectedIdsAtStart.length} selected), then click Done:`,
            options: [{ label: `Done (${c.selectedIdsAtStart.length})`, value: 'DONE' }],
          };
        if (c.points.length === 0) return { prompt: 'Specify first source point:' };
        if (c.points.length === 1) return { prompt: 'Specify first destination point:' };
        if (c.points.length === 2)
          return {
            prompt: 'Specify second source point (or press Enter to Move using 1 pair):',
            options: [{ label: 'Move Only (Done)', value: '' }],
          };
        return { prompt: `Specify second destination point (${c.textParam === 'SCALE' ? 'Scale ON' : 'No Scale'}):` };
      case 'LENGTHEN':
        return { prompt: `Click near line, arc, or open polyline end to adjust by ${c.numericParam >= 0 ? '+' : ''}${c.numericParam}:` };
      case 'TEXTEDIT':
        return { prompt: 'Click any text, multiline text, leader, or dimension to edit (ESC to exit):' };
      case 'ERASE':
        return { prompt: 'Click objects to erase (Enter/ESC to exit):' };
      case 'DIMLINEAR':
      case 'DIMALIGNED':
        if (c.points.length === 0) return { prompt: 'Specify first extension line origin:' };
        if (c.points.length === 1) return { prompt: 'Specify second extension line origin:' };
        return { prompt: 'Specify dimension line location:' };
      case 'DIMANGULAR':
        if (c.points.length === 0) return { prompt: 'Specify angle vertex:' };
        if (c.points.length === 1) return { prompt: 'Specify first angle ray point:' };
        if (c.points.length === 2) return { prompt: 'Specify second angle ray point:' };
        return { prompt: 'Specify dimension arc location:' };
      case 'DIMRADIUS':
      case 'DIMDIAMETER':
      case 'DIMARC':
        return c.points.length === 0
          ? { prompt: 'Select circle or arc:' }
          : { prompt: 'Specify dimension text location:' };
      case 'DIMCONTINUE':
      case 'DIMBASELINE':
        return {
          prompt:
            lastLinearDim || doc.entities.some((e) => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned'))
              ? 'Specify next extension line origin (Enter/ESC to finish):'
              : 'Create a Linear/Aligned dimension first.',
        };
      case 'DIMORDINATE':
        return c.points.length === 0 ? { prompt: 'Specify feature location:' } : { prompt: 'Specify leader endpoint:' };
      case 'LEADER':
      case 'MLEADER':
        if (c.points.length === 0) return { prompt: 'Specify leader arrow point:' };
        if (c.points.length === 1) return { prompt: 'Specify leader landing point:' };
        return { prompt: 'Specify next point or Finish:', options: [{ label: 'Enter Text & Finish', value: '' }] };
      case 'PAN':
        return { prompt: 'Drag on canvas to Pan viewport (ESC to exit).' };
      case 'ZOOM_WINDOW':
        return c.points.length === 0 ? { prompt: 'Specify first corner of zoom window:' } : { prompt: 'Specify opposite corner:' };
      case 'SELECTSIMILAR':
        return { prompt: 'Click an object to select all objects of same type & layer:' };
      case 'DIST':
        return c.points.length === 0
          ? { prompt: 'Specify first point to measure:' }
          : { prompt: 'Specify second point to measure distance & angle:' };
      case 'AREA':
        return c.points.length === 0
          ? { prompt: 'Specify first corner point of area boundary:' }
          : {
              prompt: 'Specify next boundary vertex (Space/Enter when 3+ points):',
              options: [
                ...(c.points.length >= 3 ? [{ label: 'Compute Area', value: '' }] : []),
                { label: 'Undo', value: 'U' },
              ],
            };
      case 'ID':
        return { prompt: 'Specify point to identify exact X, Y, Z coordinates:' };
      default:
        return { prompt: 'Specify point:' };
    }
  }, [activeCommand, doc.entities, lastLinearDim]);

  // Compute associative ref if snapped to an entity grip
  const captureAssocRef = useCallback(
    (snap: SnapResult | null): { entityId: string; gripIndex: number } | null => {
      if (!snap?.entityId) return null;
      const ent = doc.entities.find((e) => e.id === snap.entityId);
      if (!ent) return null;
      const grips = getEntityGrips(ent);
      let bestIdx = -1;
      let bestD = 1e-3;
      grips.forEach((g, idx) => {
        const d = dist(g, snap.point);
        if (d < bestD) {
          bestD = d;
          bestIdx = idx;
        }
      });
      return bestIdx >= 0 ? { entityId: ent.id, gripIndex: bestIdx } : null;
    },
    [doc.entities]
  );

  // Advance active command with a resolved world point
  // rawPt preserves exact cursor/touch hit coordinates for entity selection & pick-side decisions without OSNAP hijacking
  const handleCommandPoint = useCallback(
    (pt: Point2D, snap: SnapResult | null, pickPx = 12, rawPt?: Point2D) => {
      if (!activeCommand) return;
      const c = activeCommand;
      const baseProps = baseEntityProps();
      const pickTol = pickPx / camera.zoom;
      const pickWorld = rawPt ?? pt;

      switch (c.id) {
        case 'LINE': {
          if (c.points.length >= 1) {
            const prevPt = c.points[c.points.length - 1];
            const newLine: LineEntity = {
              ...baseProps,
              id: createId('line'),
              type: 'line',
              p1: prevPt,
              p2: pt,
            };
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, newLine] }), true);
          }
          setActiveCommand({ ...c, points: [...c.points, pt] });
          break;
        }

        case 'PLINE':
        case 'MLINE':
        case 'SPLINE': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
          break;
        }

        case 'XLINE':
        case 'RAY': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const origin = c.points[0];
            if (dist(origin, pt) < 1e-4) {
              appendLog(`${c.id}: Direction point must differ from origin.`, 'error');
              break;
            }
            const dir = normalize(sub(pt, origin));
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  {
                    ...baseProps,
                    id: createId(c.id.toLowerCase()),
                    type: c.id === 'XLINE' ? 'xline' : 'ray',
                    origin,
                    direction: dir,
                  },
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'CIRCLE': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const rawDist = dist(c.points[0], pt);
            const r = Math.max(0.5, c.textParam === 'D' ? rawDist / 2 : rawDist);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  { ...baseProps, id: createId('circle'), type: 'circle', center: c.points[0], radius: r },
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'ARC': {
          if (c.points.length < 2) {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else if (c.textParam === '3P') {
            const arcSpec = arcAnglesFrom3Points(c.points[0], c.points[1], pt);
            if (!arcSpec) {
              appendLog('ARC: Three points are collinear; pick a non-collinear third point.', 'error');
              break;
            }
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  {
                    ...baseProps,
                    id: createId('arc'),
                    type: 'arc',
                    center: arcSpec.center,
                    radius: arcSpec.radius,
                    startAngle: arcSpec.startAngle,
                    endAngle: arcSpec.endAngle,
                  },
                ],
              }),
              true
            );
            setActiveCommand(null);
          } else {
            const center = c.points[0];
            const start = c.points[1];
            const r = Math.max(0.5, dist(center, start));
            const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
            const endAngle = Math.atan2(pt.y - center.y, pt.x - center.x);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  { ...baseProps, id: createId('arc'), type: 'arc', center, radius: r, startAngle, endAngle },
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'ELLIPSE': {
          if (c.points.length < 2) {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else {
            const center = c.points[0];
            const maj = c.points[1];
            const rx = Math.max(1, dist(center, maj));
            const ry = Math.max(1, dist(center, pt));
            const rotation = Math.atan2(maj.y - center.y, maj.x - center.x);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  { ...baseProps, id: createId('ellipse'), type: 'ellipse', center, rx, ry, rotation },
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'RECTANG': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  { ...baseProps, id: createId('rect'), type: 'rect', p1: c.points[0], p2: pt },
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'POLYGON': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const center = c.points[0];
            const radius = Math.max(1, dist(center, pt));
            const rotation = Math.atan2(pt.y - center.y, pt.x - center.x);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  {
                    ...baseProps,
                    id: createId('poly'),
                    type: 'polygon',
                    center,
                    radius,
                    sides: Math.max(3, Math.round(c.numericParam || 6)),
                    rotation,
                    inscribed: true,
                  },
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'POINT': {
          updateDocument(
            (prev) => ({
              ...prev,
              entities: [...prev.entities, { ...baseProps, id: createId('pt'), type: 'point', position: pt }],
            }),
            true
          );
          break;
        }

        case 'BOUNDARY': {
          const matched = findSmallestEnclosingBoundary(pickWorld, visibleEntities);
          if (matched && matched.boundary.length >= 3) {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  {
                    ...baseProps,
                    id: createId('bnd'),
                    type: 'polyline',
                    points: matched.boundary,
                    closed: true,
                  },
                ],
              }),
              true
            );
            appendLog('BOUNDARY: Closed polyline boundary generated.', 'info');
            setActiveCommand(null);
          } else {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          }
          break;
        }

        case 'HATCH': {
          const matched = findSmallestEnclosingBoundary(pickWorld, visibleEntities);
          let boundary: Point2D[] = matched ? matched.boundary : [];
          if (boundary.length < 3) {
            const tol = Math.max(pickTol, 14 / camera.zoom);
            const hit = hitTestEntities(pickWorld, visibleEntities, tol, doc.blocks);
            if (hit?.type === 'rect') boundary = getRectVertices(hit);
            else if (hit?.type === 'polygon') boundary = getPolygonVertices(hit);
            else if ((hit?.type === 'polyline' || hit?.type === 'mline') && hit.closed) boundary = [...hit.points];
            else if (hit?.type === 'circle') {
              for (let i = 0; i < 48; i++) boundary.push(polarPoint(hit.center, hit.radius, (i * Math.PI * 2) / 48));
            }
          }
          if (boundary.length >= 3) {
            const pat = (c.textParam as HatchPatternName) || 'ANSI31';
            const hatchScale = Math.max(10, c.numericParam || 200);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [...prev.entities, createDefaultHatch(boundary, baseProps, pat, hatchScale, 45)],
              }),
              true
            );
            appendLog(`HATCH: "${pat}" hatch created inside closed boundary.`, 'info');
            setActiveCommand(null);
            break;
          }
          appendLog('HATCH: No closed boundary found at pick point. Click inside a closed shape or line loop.', 'error');
          break;
        }

        case 'TEXT':
        case 'MTEXT': {
          const isMulti = c.id === 'MTEXT';
          setTextModalPrompt({
            title: isMulti ? 'Multiline Text Contents' : 'Single-Line Text Contents',
            defaultVal: 'NOTE',
            onConfirm: (txt) => {
              if (!txt.trim()) return;
              updateDocument(
                (prev) => {
                  const styleHeight =
                    prev.textStyles.find((s) => s.id === prev.activeTextStyleId)?.height ||
                    prev.textStyles[0]?.height ||
                    prev.dimStyles.find((d) => d.id === prev.activeDimStyleId)?.textHeight ||
                    prev.dimStyles[0]?.textHeight ||
                    180;
                  return {
                    ...prev,
                    entities: [
                      ...prev.entities,
                      isMulti
                        ? {
                            ...baseProps,
                            id: createId('mtext'),
                            type: 'mtext',
                            position: pt,
                            text: txt,
                            height: styleHeight,
                            width: styleHeight * 12,
                            rotation: 0,
                            align: 'left',
                            styleId: prev.activeTextStyleId,
                          }
                        : {
                            ...baseProps,
                            id: createId('txt'),
                            type: 'text',
                            position: pt,
                            text: txt,
                            height: styleHeight,
                            rotation: 0,
                            align: 'left',
                            styleId: prev.activeTextStyleId,
                          },
                    ],
                  };
                },
                true
              );
            },
          });
          setActiveCommand(null);
          break;
        }

        case 'INSERT': {
          const blkName = c.textParam || Object.keys(doc.blocks)[0];
          if (blkName && doc.blocks[blkName]) {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  {
                    ...baseProps,
                    id: createId('blk'),
                    type: 'blockref',
                    blockName: blkName,
                    position: pt,
                    scaleX: c.numericParam || 1,
                    scaleY: c.numericParam || 1,
                    rotation: c.numericParam2 || 0,
                  },
                ],
              }),
              true
            );
            appendLog(`Inserted block "${blkName}" at (${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}).`, 'info');
          }
          setActiveCommand(null);
          break;
        }

        // --- MODIFY COMMANDS ---
        case 'MOVE':
        case 'COPY': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (hit) {
              const nextSel = new Set(selectedIds);
              if (nextSel.has(hit.id)) nextSel.delete(hit.id);
              else nextSel.add(hit.id);
              setSelectedIds(nextSel);
              setActiveCommand({ ...c, selectedIdsAtStart: Array.from(nextSel) });
            }
            break;
          }
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const delta = sub(pt, c.points[0]);
            const selSet = new Set(c.selectedIdsAtStart);
            if (c.id === 'MOVE') {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: prev.entities.map((e) =>
                    selSet.has(e.id) && !isLayerLocked(e.layerId) ? translateEntity(e, delta) : e
                  ),
                }),
                true
              );
              setActiveCommand(null);
            } else {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: [
                    ...prev.entities,
                    ...prev.entities
                      .filter((e) => selSet.has(e.id))
                      .map((e) => ({ ...translateEntity(e, delta), id: createId(e.type) })),
                  ],
                }),
                true
              );
            }
          }
          break;
        }

        case 'ROTATE': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (hit) {
              const nextSel = new Set(selectedIds);
              if (nextSel.has(hit.id)) nextSel.delete(hit.id);
              else nextSel.add(hit.id);
              setSelectedIds(nextSel);
              setActiveCommand({ ...c, selectedIdsAtStart: Array.from(nextSel) });
            }
            break;
          }
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const base = c.points[0];
            const ang = Math.atan2(pt.y - base.y, pt.x - base.x);
            const selSet = new Set(c.selectedIdsAtStart);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((e) =>
                  selSet.has(e.id) && !isLayerLocked(e.layerId) ? rotateEntity(e, base, ang) : e
                ),
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'SCALE': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (hit) {
              const nextSel = new Set(selectedIds);
              if (nextSel.has(hit.id)) nextSel.delete(hit.id);
              else nextSel.add(hit.id);
              setSelectedIds(nextSel);
              setActiveCommand({ ...c, selectedIdsAtStart: Array.from(nextSel) });
            }
            break;
          }
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else if (c.points.length === 1) {
            if (dist(c.points[0], pt) < 1e-4) {
              appendLog('SCALE: Reference point must be distinct from base point.', 'error');
              break;
            }
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else {
            const base = c.points[0];
            const refLen = Math.max(1e-6, dist(base, c.points[1]));
            const targetLen = dist(base, pt);
            const factor = Math.max(0.01, targetLen / refLen);
            const selSet = new Set(c.selectedIdsAtStart);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((e) =>
                  selSet.has(e.id) && !isLayerLocked(e.layerId) ? scaleEntity(e, base, factor) : e
                ),
              }),
              true
            );
            appendLog(`SCALE: Scaled ${selSet.size} object(s) by factor ${factor.toFixed(4)}.`, 'info');
            setActiveCommand(null);
          }
          break;
        }

        case 'MIRROR': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (hit) {
              const nextSel = new Set(selectedIds);
              if (nextSel.has(hit.id)) nextSel.delete(hit.id);
              else nextSel.add(hit.id);
              setSelectedIds(nextSel);
              setActiveCommand({ ...c, selectedIdsAtStart: Array.from(nextSel) });
            }
            break;
          }
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const m1 = c.points[0];
            if (dist(m1, pt) < 1e-4) {
              appendLog('MIRROR: Second point must differ from first point.', 'error');
              break;
            }
            const selSet = new Set(c.selectedIdsAtStart);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [
                  ...prev.entities,
                  ...prev.entities
                    .filter((e) => selSet.has(e.id))
                    .map((e) => ({ ...mirrorEntity(e, m1, pt), id: createId(e.type) })),
                ],
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'OFFSET': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (!hit) {
              appendLog('OFFSET: No object found at pick point.', 'error');
            } else if (
              hit.type === 'text' ||
              hit.type === 'mtext' ||
              hit.type === 'blockref' ||
              hit.type === 'dimension' ||
              hit.type === 'hatch' ||
              hit.type === 'point' ||
              hit.type === 'leader'
            ) {
              appendLog(`OFFSET: Cannot offset entity of type "${hit.type}". Pick a Line, XLine, Ray, Circle, Arc, Ellipse, Rectangle, Polyline, MLine, Spline, or Polygon.`, 'error');
            } else {
              setActiveCommand({ ...c, step: 1, targetEntityIds: [hit.id] });
            }
          } else {
            const src = doc.entities.find((e) => e.id === c.targetEntityIds[0]);
            if (src) {
              const off = offsetEntity(src, c.numericParam || 200, pickWorld);
              if (off) {
                updateDocument((prev) => ({ ...prev, entities: [...prev.entities, off] }), true);
                appendLog(`OFFSET: Created parallel entity at distance ${c.numericParam}.`, 'info');
              } else {
                appendLog('OFFSET: Entity type or distance invalid for offset.', 'error');
              }
            }
            setActiveCommand({ ...c, step: 0, targetEntityIds: [] });
          }
          break;
        }

        case 'TRIM': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog('TRIM: Click directly on a line, arc, circle, ray, polyline, or rectangle edge to trim.', 'error');
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog('TRIM: Entity is on a locked layer.', 'error');
            break;
          }
          if (hit.type === 'line') {
            const trimmed = trimLineAtPick(hit, pickWorld, visibleEntities, doc.blocks);
            if (trimmed) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: [...prev.entities.filter((e) => e.id !== hit.id), ...trimmed],
                }),
                true
              );
              appendLog('TRIM: Segment trimmed at intersection.', 'info');
            } else {
              appendLog('TRIM: No intersecting cutting edge found on this line.', 'error');
            }
          } else if (hit.type === 'arc') {
            const trimmed = trimArcAtPick(hit, pickWorld, visibleEntities, doc.blocks);
            if (trimmed) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: [...prev.entities.filter((e) => e.id !== hit.id), ...trimmed],
                }),
                true
              );
              appendLog('TRIM: Arc trimmed at intersection.', 'info');
            } else {
              appendLog('TRIM: No intersecting cutting edge found on this arc.', 'error');
            }
          } else if (hit.type === 'circle') {
            const trimmed = trimCircleAtPick(hit, pickWorld, visibleEntities, doc.blocks);
            if (trimmed) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: [...prev.entities.filter((e) => e.id !== hit.id), ...trimmed],
                }),
                true
              );
              appendLog('TRIM: Circle trimmed at intersection.', 'info');
            } else {
              appendLog('TRIM: Need at least 2 intersection points on circle to trim.', 'error');
            }
          } else if (hit.type === 'xline' || hit.type === 'ray') {
            const trimmed = trimXLineOrRayAtPick(hit, pickWorld, visibleEntities, doc.blocks);
            if (trimmed) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: [...prev.entities.filter((e) => e.id !== hit.id), ...trimmed],
                }),
                true
              );
              appendLog(`TRIM: ${hit.type.toUpperCase()} trimmed at intersection.`, 'info');
            } else {
              appendLog(`TRIM: No intersecting cutting edge found on this ${hit.type}.`, 'error');
            }
          } else if (hit.type === 'polyline') {
            const trimmed = trimPolylineAtPick(hit, pickWorld, visibleEntities, doc.blocks);
            if (trimmed) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: [...prev.entities.filter((e) => e.id !== hit.id), ...trimmed],
                }),
                true
              );
              appendLog(
                trimmed.length === 0
                  ? 'TRIM: Polyline segment removed.'
                  : hit.closed
                    ? 'TRIM: Closed polyline opened cleanly at cutting edges.'
                    : 'TRIM: Polyline trimmed cleanly at intersection.',
                'info'
              );
            } else {
              appendLog('TRIM: No intersecting cutting edge found on this polyline segment.', 'error');
            }
          } else if (hit.type === 'rect' || hit.type === 'polygon' || hit.type === 'mline') {
            const explodedLines = explodeEntity(hit, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
            let bestSeg: LineEntity | null = null;
            let bestD = Infinity;
            for (const seg of explodedLines) {
              const d = closestPointOnSegment(pickWorld, seg.p1, seg.p2).distance;
              if (d < bestD) {
                bestD = d;
                bestSeg = seg;
              }
            }
            if (bestSeg) {
              const others = [
                ...visibleEntities.filter((e) => e.id !== hit.id),
                ...explodedLines.filter((s) => s.id !== bestSeg!.id),
              ];
              const trimmed = trimLineAtPick(bestSeg, pickWorld, others, doc.blocks);
              if (trimmed) {
                updateDocument(
                  (prev) => ({
                    ...prev,
                    entities: [
                      ...prev.entities.filter((e) => e.id !== hit.id),
                      ...explodedLines.filter((s) => s.id !== bestSeg!.id),
                      ...trimmed,
                    ],
                  }),
                  true
                );
                appendLog(`TRIM: Trimmed ${hit.type} segment at intersection.`, 'info');
              } else {
                appendLog('TRIM: No intersecting cutting edge found on this segment.', 'error');
              }
            }
          } else {
            appendLog(`TRIM: Entity type "${hit.type}" cannot be trimmed directly.`, 'error');
          }
          break;
        }

        case 'EXTEND': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog('EXTEND: Click near the end of a line, arc, or open polyline to extend.', 'error');
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog('EXTEND: Entity is on a locked layer.', 'error');
            break;
          }
          if (hit.type === 'line') {
            const extended = extendLineToBoundary(hit, pickWorld, visibleEntities, doc.blocks);
            if (extended) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: prev.entities.map((e) => (e.id === hit.id ? extended : e)),
                }),
                true
              );
              appendLog('EXTEND: Line extended to boundary.', 'info');
            } else {
              appendLog('EXTEND: No boundary edge found in extension direction.', 'error');
            }
          } else if (hit.type === 'arc') {
            const extended = extendArcToBoundary(hit, pickWorld, visibleEntities, doc.blocks);
            if (extended) {
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: prev.entities.map((e) => (e.id === hit.id ? extended : e)),
                }),
                true
              );
              appendLog('EXTEND: Arc extended to boundary.', 'info');
            } else {
              appendLog('EXTEND: No boundary edge found along arc path.', 'error');
            }
          } else if (hit.type === 'polyline' && !hit.closed && hit.points.length >= 2) {
            const dStart = dist(pickWorld, hit.points[0]);
            const lastIdx = hit.points.length - 1;
            const dEnd = dist(pickWorld, hit.points[lastIdx]);
            const extendEndSide = dEnd <= dStart;
            const seg: LineEntity = {
              ...baseProps,
              id: '__poly_end_seg__',
              type: 'line',
              p1: extendEndSide ? hit.points[lastIdx - 1] : hit.points[1],
              p2: extendEndSide ? hit.points[lastIdx] : hit.points[0],
            };
            const others = visibleEntities.filter((e) => e.id !== hit.id);
            const extended = extendLineToBoundary(seg, seg.p2, others, doc.blocks);
            if (extended) {
              const newTip = dist(extended.p2, seg.p2) > 1e-4 ? extended.p2 : extended.p1;
              const nextPts = [...hit.points];
              if (extendEndSide) nextPts[lastIdx] = newTip;
              else nextPts[0] = newTip;
              updateDocument(
                (prev) => ({
                  ...prev,
                  entities: prev.entities.map((e) => (e.id === hit.id ? { ...hit, points: nextPts } : e)),
                }),
                true
              );
              appendLog('EXTEND: Open polyline extended to boundary.', 'info');
            } else {
              appendLog('EXTEND: No boundary edge found in extension direction.', 'error');
            }
          } else if (hit.type === 'polyline' || hit.type === 'mline') {
            const explodedLines = explodeEntity(hit, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
            let bestSeg: LineEntity | null = null;
            let bestD = Infinity;
            for (const seg of explodedLines) {
              const d = closestPointOnSegment(pickWorld, seg.p1, seg.p2).distance;
              if (d < bestD) {
                bestD = d;
                bestSeg = seg;
              }
            }
            if (bestSeg) {
              const others = [
                ...visibleEntities.filter((e) => e.id !== hit.id),
                ...explodedLines.filter((s) => s.id !== bestSeg!.id),
              ];
              const extended = extendLineToBoundary(bestSeg, pickWorld, others, doc.blocks);
              if (extended) {
                updateDocument(
                  (prev) => ({
                    ...prev,
                    entities: [
                      ...prev.entities.filter((e) => e.id !== hit.id),
                      ...explodedLines.map((s) => (s.id === bestSeg!.id ? extended : s)),
                    ],
                  }),
                  true
                );
                appendLog(`EXTEND: Extended ${hit.type} segment to boundary.`, 'info');
              } else {
                appendLog('EXTEND: No boundary edge found in extension direction.', 'error');
              }
            }
          } else {
            appendLog('EXTEND: Select a Line, Arc, Polyline, or Multiline to extend.', 'error');
          }
          break;
        }

        case 'FILLET':
        case 'CHAMFER': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog(`${c.id}: Click directly on a line segment.`, 'error');
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog(`${c.id}: Entity is on a locked layer.`, 'error');
            break;
          }
          const pickEdgeIndex = (ent: CadEntity, p: Point2D): { segIdx: number; line: LineEntity | null } => {
            if (ent.type === 'line') return { segIdx: -1, line: ent };
            if (ent.type === 'rect' || ent.type === 'polyline' || ent.type === 'polygon' || ent.type === 'mline') {
              const parts = explodeEntity(ent, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
              let bestIdx = -1;
              let bestD = Infinity;
              parts.forEach((seg, idx) => {
                const d = closestPointOnSegment(p, seg.p1, seg.p2).distance;
                if (d < bestD) {
                  bestD = d;
                  bestIdx = idx;
                }
              });
              return { segIdx: bestIdx, line: bestIdx >= 0 ? parts[bestIdx] : null };
            }
            return { segIdx: -1, line: null };
          };

          const pickedInfo = pickEdgeIndex(hit, pickWorld);
          if (!pickedInfo.line) {
            appendLog(`${c.id}: Select a Line, Polyline, Rectangle, or Polygon edge.`, 'error');
            break;
          }

          if (c.targetEntityIds.length === 0) {
            setActiveCommand({
              ...c,
              targetEntityIds: [hit.id],
              pickPoints: [pickWorld],
              compoundSegIndices: [pickedInfo.segIdx],
            });
          } else {
            const ent1 = doc.entities.find((e) => e.id === c.targetEntityIds[0]);
            const segIdx1 = c.compoundSegIndices?.[0] ?? -1;
            const pick1 = c.pickPoints?.[0];
            if (!ent1) {
              setActiveCommand(null);
              break;
            }
            const sameEntitySameEdge = ent1.id === hit.id && segIdx1 === pickedInfo.segIdx;
            if (sameEntitySameEdge) {
              appendLog(`${c.id}: Second edge must be distinct from the first edge.`, 'error');
              setActiveCommand(null);
              break;
            }

            const parts1 = ent1.type === 'line' ? [ent1] : explodeEntity(ent1, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
            const parts2 = hit.id === ent1.id
              ? parts1
              : hit.type === 'line'
                ? [hit]
                : explodeEntity(hit, doc.blocks).filter((e): e is LineEntity => e.type === 'line');

            const line1 = ent1.type === 'line' ? ent1 : parts1[segIdx1];
            const line2 = hit.type === 'line' ? hit : parts2[pickedInfo.segIdx];
            if (!line1 || !line2) {
              setActiveCommand(null);
              break;
            }

            if (c.id === 'FILLET') {
              const res = filletLines(line1, line2, Math.max(0, c.numericParam), pick1, pickWorld);
              if (res) {
                updateDocument((prev) => {
                  const replacedIds = new Set([ent1.id, hit.id]);
                  const nextEnts = prev.entities.filter((e) => !replacedIds.has(e.id));
                  if (ent1.id === hit.id) {
                    const updatedParts = parts1.map((seg, i) =>
                      i === segIdx1 ? res.line1 : i === pickedInfo.segIdx ? res.line2 : seg
                    );
                    nextEnts.push(...updatedParts);
                  } else {
                    if (ent1.type === 'line') {
                      nextEnts.push(res.line1);
                    } else {
                      nextEnts.push(...parts1.map((seg, i) => (i === segIdx1 ? res.line1 : seg)));
                    }
                    if (hit.type === 'line') {
                      nextEnts.push(res.line2);
                    } else {
                      nextEnts.push(...parts2.map((seg, i) => (i === pickedInfo.segIdx ? res.line2 : seg)));
                    }
                  }
                  if (res.arc) nextEnts.push(res.arc);
                  return { ...prev, entities: nextEnts };
                }, true);
                appendLog(`FILLET: Created fillet corner (R=${c.numericParam}).`, 'info');
              } else {
                appendLog('FILLET: Edges are collinear or radius is too large for segment lengths.', 'error');
              }
            } else {
              const res = chamferLines(
                line1,
                line2,
                Math.max(0, c.numericParam),
                Math.max(0, c.numericParam2),
                pick1,
                pickWorld
              );
              if (res) {
                updateDocument((prev) => {
                  const replacedIds = new Set([ent1.id, hit.id]);
                  const nextEnts = prev.entities.filter((e) => !replacedIds.has(e.id));
                  if (ent1.id === hit.id) {
                    const updatedParts = parts1.map((seg, i) =>
                      i === segIdx1 ? res.line1 : i === pickedInfo.segIdx ? res.line2 : seg
                    );
                    nextEnts.push(...updatedParts);
                  } else {
                    if (ent1.type === 'line') {
                      nextEnts.push(res.line1);
                    } else {
                      nextEnts.push(...parts1.map((seg, i) => (i === segIdx1 ? res.line1 : seg)));
                    }
                    if (hit.type === 'line') {
                      nextEnts.push(res.line2);
                    } else {
                      nextEnts.push(...parts2.map((seg, i) => (i === pickedInfo.segIdx ? res.line2 : seg)));
                    }
                  }
                  if (res.chamferLine) nextEnts.push(res.chamferLine);
                  return { ...prev, entities: nextEnts };
                }, true);
                appendLog(`CHAMFER: Created chamfer bevel (D1=${c.numericParam}, D2=${c.numericParam2}).`, 'info');
              } else {
                appendLog('CHAMFER: Lines are parallel or chamfer distance exceeds edge length.', 'error');
              }
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'STRETCH': {
          if (c.points.length < 3) {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else {
            const box: BBox = {
              minX: Math.min(c.points[0].x, c.points[1].x),
              minY: Math.min(c.points[0].y, c.points[1].y),
              maxX: Math.max(c.points[0].x, c.points[1].x),
              maxY: Math.max(c.points[0].y, c.points[1].y),
            };
            const delta = sub(pt, c.points[2]);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((e) =>
                  !isLayerLocked(e.layerId) && entityIntersectsBox(e, box, prev.blocks)
                    ? stretchEntity(e, box, delta)
                    : e
                ),
              }),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'BREAK': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog('BREAK: Click directly on a line, arc, circle, rect, or polyline.', 'error');
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog('BREAK: Entity is on a locked layer.', 'error');
            break;
          }
          const breakPt =
            snap && dist(pickWorld, snap.point) <= pickTol * 1.6
              ? snap.point
              : pickWorld;
          const broken = breakEntityAtPoint(hit, breakPt, doc.blocks);
          if (broken && broken.length > 0) {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [...prev.entities.filter((e) => e.id !== hit.id), ...broken],
              }),
              true
            );
            appendLog(`BREAK: Split ${hit.type} at break point.`, 'info');
            setActiveCommand(null);
          } else {
            appendLog('BREAK: Pick closer to the interior of the segment (away from endpoints).', 'error');
          }
          break;
        }

        case 'LENGTHEN': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog('LENGTHEN: Click near the end of a line, arc, or open polyline.', 'error');
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog('LENGTHEN: Entity is on a locked layer.', 'error');
            break;
          }
          const delta = c.numericParam;
          if (Math.abs(delta) < 1e-4) {
            appendLog('LENGTHEN: Delta cannot be zero.', 'error');
            break;
          }
          const lengthened = lengthenEntityByDelta(hit, pickWorld, delta);
          if (lengthened) {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((e) => (e.id === hit.id ? lengthened : e)),
              }),
              true
            );
            appendLog(`LENGTHEN: Adjusted ${hit.type} by ${delta >= 0 ? '+' : ''}${delta}.`, 'info');
          } else {
            appendLog('LENGTHEN: Pick a Line, Arc, or open Polyline (delta cannot shrink length below 0).', 'error');
          }
          break;
        }

        case 'BLOCK':
        case 'JOIN':
        case 'ARRAY': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit) {
            const nextSel = new Set(selectedIds);
            if (nextSel.has(hit.id)) nextSel.delete(hit.id);
            else nextSel.add(hit.id);
            setSelectedIds(nextSel);
            setActiveCommand({ ...c, selectedIdsAtStart: Array.from(nextSel) });
          } else {
            appendLog(`${c.id}: Click an object (or drag a selection box), then click Done or press Enter.`, 'info');
          }
          break;
        }

        case 'EXPLODE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog('EXPLODE: Click a Block, Polyline, Rectangle, Hatch, Dimension, or Polygon.', 'error');
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog('EXPLODE: Entity is on a locked layer.', 'error');
            break;
          }
          const parts = explodeEntity(hit, doc.blocks);
          if (parts.length === 1 && parts[0] === hit) {
            appendLog(`EXPLODE: "${hit.type}" is already a primitive entity.`, 'info');
          } else {
            updateDocument(
              (prev) => ({
                ...prev,
                entities: [...prev.entities.filter((e) => e.id !== hit.id), ...parts],
              }),
              true
            );
            appendLog(`EXPLODE: Exploded ${hit.type} into ${parts.length} entities.`, 'command');
            setActiveCommand(null);
          }
          break;
        }

        case 'ALIGN': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (hit) {
              const nextSel = new Set(selectedIds);
              if (nextSel.has(hit.id)) nextSel.delete(hit.id);
              else nextSel.add(hit.id);
              setSelectedIds(nextSel);
              setActiveCommand({ ...c, selectedIdsAtStart: Array.from(nextSel) });
            }
            break;
          }
          if (c.points.length < 3) {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else {
            const [s1, d1, s2] = c.points;
            const d2 = pt;
            const srcLen = dist(s1, s2);
            const dstLen = dist(d1, d2);
            const a1 = srcLen > 1e-5 ? Math.atan2(s2.y - s1.y, s2.x - s1.x) : 0;
            const a2 = dstLen > 1e-5 ? Math.atan2(d2.y - d1.y, d2.x - d1.x) : a1;
            const rotAng = a2 - a1;
            const scaleFac = c.textParam === 'SCALE' && srcLen > 1e-4 && dstLen > 1e-4 ? dstLen / srcLen : 1;
            const shift = sub(d1, s1);
            const selSet = new Set(c.selectedIdsAtStart);
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.map((e) => {
                  if (!selSet.has(e.id) || isLayerLocked(e.layerId)) return e;
                  let transformed = rotateEntity(e, s1, rotAng);
                  if (Math.abs(scaleFac - 1) > 1e-6) {
                    transformed = scaleEntity(transformed, s1, scaleFac);
                  }
                  return translateEntity(transformed, shift);
                }),
              }),
              true
            );
            appendLog(
              Math.abs(scaleFac - 1) > 1e-6
                ? `ALIGN: Aligned & scaled ${selSet.size} object(s) (${scaleFac.toFixed(3)}x).`
                : `ALIGN: Aligned ${selSet.size} object(s).`,
              'info'
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'ERASE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit && !isLayerLocked(hit.layerId)) {
            updateDocument(
              (prev) => ({ ...prev, entities: prev.entities.filter((e) => e.id !== hit.id) }),
              true
            );
            appendLog(`ERASE: Deleted ${hit.type}.`, 'info');
          } else if (!hit) {
            appendLog('ERASE: No object at pick point.', 'info');
          }
          break;
        }

        case 'TEXTEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, Math.max(pickTol, 14 / camera.zoom), doc.blocks);
          if (hit && (hit.type === 'text' || hit.type === 'mtext' || hit.type === 'leader' || hit.type === 'dimension')) {
            setSelectedIds(new Set([hit.id]));
            setActiveCommand(null);
            openEditTextForEntity(hit);
          } else {
            appendLog('TEXTEDIT: Click directly on a text, multiline text, leader, or dimension.', 'error');
          }
          break;
        }

        // --- DIMENSION COMMANDS ---
        case 'DIMLINEAR':
        case 'DIMALIGNED': {
          const ref = captureAssocRef(snap);
          if (c.points.length < 2) {
            setActiveCommand({ ...c, points: [...c.points, pt], refs: [...c.refs, ref] });
          } else {
            const [p1, p2] = c.points;
            const assocRefs: AssociativeRef[] = [];
            if (c.refs[0]) assocRefs.push({ ...c.refs[0], anchorRole: 'p1' });
            if (c.refs[1]) assocRefs.push({ ...c.refs[1], anchorRole: 'p2' });
            const draftDim: DimensionEntity = {
              ...baseProps,
              id: createId('dim'),
              type: 'dimension',
              subtype: c.id === 'DIMLINEAR' ? 'linear' : 'aligned',
              p1,
              p2,
              textPos: pt,
              styleId: doc.activeDimStyleId,
              associativeRefs: assocRefs,
            };
            const geom = getDimensionGeometry(draftDim);
            const newDim: DimensionEntity = {
              ...draftDim,
              textPos: geom.textCenter,
              linearAxis: geom.linearAxis,
            };
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, newDim] }), true);
            setLastLinearDim(newDim);
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMCONTINUE':
        case 'DIMBASELINE': {
          const baseDim =
            lastLinearDim ||
            [...doc.entities]
              .reverse()
              .find((e): e is DimensionEntity => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned')) ||
            null;
          if (!baseDim) {
            appendLog(`${c.id}: Create a Linear/Aligned dimension first.`, 'error');
            setActiveCommand(null);
            break;
          }
          const isCont = c.id === 'DIMCONTINUE';
          const newP1 = isCont ? baseDim.p2 : baseDim.p1;
          const baseGeom = getDimensionGeometry(baseDim);
          const bd1 = baseGeom.d1 ?? baseDim.p1;
          const bd2 = baseGeom.d2 ?? baseDim.p2;
          let nextTextPos: Point2D;
          if (baseDim.subtype === 'linear') {
            const axis = baseGeom.linearAxis || baseDim.linearAxis || 'horizontal';
            if (axis === 'vertical') {
              const signX = Math.sign(bd1.x - baseDim.p1.x) || 1;
              nextTextPos = {
                x: bd1.x + (isCont ? 0 : signX * 450),
                y: (newP1.y + pt.y) / 2,
              };
            } else {
              const signY = Math.sign(bd1.y - baseDim.p1.y) || 1;
              nextTextPos = {
                x: (newP1.x + pt.x) / 2,
                y: bd1.y + (isCont ? 0 : signY * 450),
              };
            }
          } else {
            const midNew = midpoint(newP1, pt);
            const u = normalize(sub(pt, newP1));
            let n = perp(u);
            if (dot(n, sub(bd1, baseDim.p1)) < 0) n = scaleVec(n, -1);
            const baseOff = Math.max(200, Math.abs(dot(sub(bd1, baseDim.p1), n)));
            const totalOff = isCont ? baseOff : baseOff + 450;
            nextTextPos = add(midNew, scaleVec(n, totalOff));
            void bd2;
          }

          const draftDim: DimensionEntity = {
            ...baseProps,
            id: createId('dim'),
            type: 'dimension',
            subtype: baseDim.subtype,
            linearAxis: baseDim.linearAxis,
            p1: newP1,
            p2: pt,
            textPos: nextTextPos,
            styleId: doc.activeDimStyleId,
          };
          const geom = getDimensionGeometry(draftDim);
          const newDim: DimensionEntity = {
            ...draftDim,
            textPos: geom.textCenter,
            linearAxis: geom.linearAxis,
          };
          updateDocument((prev) => ({ ...prev, entities: [...prev.entities, newDim] }), true);
          setLastLinearDim(newDim);
          break;
        }

        case 'DIMANGULAR': {
          if (c.points.length < 3) {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else {
            const [vertex, p1, p2] = c.points;
            const newDim: DimensionEntity = {
              ...baseProps,
              id: createId('dim'),
              type: 'dimension',
              subtype: 'angular',
              p1,
              p2,
              p3: vertex,
              textPos: pt,
              styleId: doc.activeDimStyleId,
            };
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, newDim] }), true);
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMRADIUS':
        case 'DIMDIAMETER':
        case 'DIMARC': {
          if (c.points.length === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, Math.max(pickTol, 14 / camera.zoom), doc.blocks);
            let targetCircleOrArc: CadEntity | null =
              hit && (hit.type === 'circle' || hit.type === 'arc') ? hit : null;
            let fromBlock = false;
            if (!targetCircleOrArc && hit?.type === 'blockref') {
              const children = flattenBlockPrimitives(hit, doc.blocks).filter(
                (ch) => ch.type === 'circle' || ch.type === 'arc'
              );
              let bestD = Infinity;
              for (const ch of children) {
                if (ch.type === 'circle' || ch.type === 'arc') {
                  const d = Math.abs(dist(pickWorld, ch.center) - ch.radius);
                  if (d < bestD) {
                    bestD = d;
                    targetCircleOrArc = ch;
                    fromBlock = true;
                  }
                }
              }
            }
            if (targetCircleOrArc && (targetCircleOrArc.type === 'circle' || targetCircleOrArc.type === 'arc')) {
              if (c.id === 'DIMARC' && targetCircleOrArc.type === 'arc') {
                const p1 = polarPoint(targetCircleOrArc.center, targetCircleOrArc.radius, targetCircleOrArc.startAngle);
                const p2 = polarPoint(targetCircleOrArc.center, targetCircleOrArc.radius, targetCircleOrArc.endAngle);
                setActiveCommand({
                  ...c,
                  points: [p1, p2, targetCircleOrArc.center],
                  targetEntityIds: fromBlock ? [] : [targetCircleOrArc.id],
                });
              } else {
                const ang = Math.atan2(pickWorld.y - targetCircleOrArc.center.y, pickWorld.x - targetCircleOrArc.center.x);
                const edgePt = polarPoint(targetCircleOrArc.center, targetCircleOrArc.radius, ang);
                setActiveCommand({
                  ...c,
                  points: [targetCircleOrArc.center, edgePt],
                  targetEntityIds: fromBlock ? [] : [targetCircleOrArc.id],
                });
              }
            } else {
              appendLog(`${c.id}: Click directly on a Circle or Arc.`, 'error');
            }
          } else {
            const newDim: DimensionEntity = {
              ...baseProps,
              id: createId('dim'),
              type: 'dimension',
              subtype: c.id === 'DIMRADIUS' ? 'radius' : c.id === 'DIMDIAMETER' ? 'diameter' : 'arcLength',
              p1: c.points[0],
              p2: c.points[1],
              p3: c.points[2],
              textPos: pt,
              styleId: doc.activeDimStyleId,
              associativeRefs:
                c.targetEntityIds[0] && c.id !== 'DIMARC'
                  ? [
                      { entityId: c.targetEntityIds[0], anchorRole: 'p1', gripIndex: 0 },
                      { entityId: c.targetEntityIds[0], anchorRole: 'p2', gripIndex: 1 },
                    ]
                  : undefined,
            };
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, newDim] }), true);
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMORDINATE': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const p1 = c.points[0];
            const axis: 'X' | 'Y' = Math.abs(pt.x - p1.x) >= Math.abs(pt.y - p1.y) ? 'Y' : 'X';
            const newDim: DimensionEntity = {
              ...baseProps,
              id: createId('dim'),
              type: 'dimension',
              subtype: 'ordinate',
              p1,
              p2: pt,
              textPos: pt,
              ordinateAxis: axis,
              styleId: doc.activeDimStyleId,
            };
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, newDim] }), true);
            setActiveCommand(null);
          }
          break;
        }

        case 'LEADER':
        case 'MLEADER': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
          break;
        }

        case 'ZOOM_WINDOW': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const container = containerRef.current;
            if (container) {
              const rect = container.getBoundingClientRect();
              const w = Math.max(1, Math.abs(pt.x - c.points[0].x));
              const h = Math.max(1, Math.abs(pt.y - c.points[0].y));
              const zoom = Math.min(rect.width / w, rect.height / h) * 0.92;
              const cx = (c.points[0].x + pt.x) / 2;
              const cy = (c.points[0].y + pt.y) / 2;
              setCamera({ zoom, panX: rect.width / 2 - cx * zoom, panY: rect.height / 2 + cy * zoom });
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'SELECTSIMILAR': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit) {
            const matched = visibleEntities.filter(
              (e) => e.type === hit.type && e.layerId === hit.layerId
            );
            setSelectedIds(new Set(matched.map((e) => e.id)));
            setRightTab('properties');
            setShowRightPanels(true);
            appendLog(`SELECTSIMILAR: Selected ${matched.length} similar ${hit.type.toUpperCase()} object(s).`, 'command');
            setActiveCommand(null);
          } else {
            appendLog('SELECTSIMILAR: Click directly on a sample object.', 'error');
          }
          break;
        }

        case 'DIST': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const p0 = c.points[0];
            const d = dist(p0, pt);
            const dx = pt.x - p0.x;
            const dy = pt.y - p0.y;
            const ang = radToDeg(Math.atan2(dy, dx));
            const s = doc.settings;
            const distStr = formatDualLength(d, s);
            const dxStr = formatLinearValue(dx, { ...s, includeUnitSuffix: s.units !== 'unitless' });
            const dyStr = formatLinearValue(dy, { ...s, includeUnitSuffix: s.units !== 'unitless' });
            const angStr = formatAngleValue(ang, s);
            const summaryText = `Distance = ${distStr} | ΔX = ${dxStr} | ΔY = ${dyStr} | Angle = ${angStr}`;
            appendLog(`DIST: ${summaryText}`, 'info');
            setMeasureCopied(false);
            setMeasureResult({
              title: 'Measure Distance',
              metrics: [
                { label: 'Distance', value: distStr },
                { label: 'ΔX', value: dxStr },
                { label: 'ΔY', value: dyStr },
                { label: 'Angle', value: angStr },
              ],
              copyText: summaryText,
            });
            setActiveCommand(null);
          }
          break;
        }

        case 'AREA': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
          break;
        }

        case 'ID': {
          const s = doc.settings;
          setSearchHighlightWorld(pt);
          const xStr = formatLinearValue(pt.x, { ...s, includeUnitSuffix: s.units !== 'unitless' });
          const yStr = formatLinearValue(pt.y, { ...s, includeUnitSuffix: s.units !== 'unitless' });
          const zStr = formatLinearValue(0, { ...s, includeUnitSuffix: s.units !== 'unitless' });
          const idSummary = `X = ${xStr}, Y = ${yStr}, Z = ${zStr}`;
          appendLog(`ID: ${idSummary}`, 'info');
          setMeasureCopied(false);
          setMeasureResult({
            title: 'Identify Coordinate (ID)',
            metrics: [
              { label: 'X', value: xStr },
              { label: 'Y', value: yStr },
              { label: 'Z', value: zStr },
            ],
            copyText: idSummary,
          });
          setActiveCommand(null);
          break;
        }
      }
    },
    [
      activeCommand,
      appendLog,
      baseEntityProps,
      camera.zoom,
      captureAssocRef,
      doc.activeDimStyleId,
      doc.blocks,
      doc.entities,
      doc.settings,
      isLayerLocked,
      lastLinearDim,
      openEditTextForEntity,
      selectedIds,
      updateDocument,
      visibleEntities,
    ]
  );

  const confirmSelectionStep = useCallback(() => {
    if (!activeCommand || !isSelectionPhase(activeCommand)) return false;
    const ids =
      activeCommand.selectedIdsAtStart.length > 0
        ? activeCommand.selectedIdsAtStart
        : Array.from(selectedIds);
    if (ids.length === 0) {
      appendLog(`${activeCommand.id}: Select at least one object first (click or drag a box).`, 'error');
      return false;
    }
    if (activeCommand.id === 'BLOCK') {
      setActiveCommand(null);
      openBlockPromptForSelection(ids);
      return true;
    }
    if (activeCommand.id === 'ARRAY') {
      setActiveCommand(null);
      setArrayModalOpen(true);
      return true;
    }
    if (activeCommand.id === 'JOIN') {
      if (ids.length < 2) {
        appendLog('JOIN: Select at least 2 connected objects.', 'error');
        return false;
      }
      runJoinForIds(ids);
      setActiveCommand(null);
      return true;
    }
    setActiveCommand({ ...activeCommand, step: 1, selectedIdsAtStart: ids });
    return true;
  }, [activeCommand, appendLog, openBlockPromptForSelection, runJoinForIds, selectedIds]);

  const finishMultiPointCommand = useCallback(
    (closeChain = false) => {
      if (!activeCommand) return;
      if (isSelectionPhase(activeCommand)) {
        confirmSelectionStep();
        return;
      }
      const c = activeCommand;
      const baseProps = baseEntityProps();

      if (c.id === 'LINE') {
        if (closeChain && c.points.length >= 3) {
          updateDocument(
            (prev) => ({
              ...prev,
              entities: [
                ...prev.entities,
                {
                  ...baseProps,
                  id: createId('line'),
                  type: 'line',
                  p1: c.points[c.points.length - 1],
                  p2: c.points[0],
                },
              ],
            }),
            true
          );
        }
        if (c.points.length >= 2) {
          appendLog('LINE: Completed.', 'info');
        }
        setActiveCommand(null);
        return;
      }

      if (c.id === 'PLINE' && c.points.length >= 2) {
        updateDocument(
          (prev) => ({
            ...prev,
            entities: [
              ...prev.entities,
              { ...baseProps, id: createId('pline'), type: 'polyline', points: c.points, closed: closeChain },
            ],
          }),
          true
        );
        appendLog('PLINE: Polyline created.', 'info');
      } else if (c.id === 'MLINE' && c.points.length >= 2) {
        updateDocument(
          (prev) => ({
            ...prev,
            entities: [
              ...prev.entities,
              {
                ...baseProps,
                id: createId('mline'),
                type: 'mline',
                points: c.points,
                offset: c.numericParam || 200,
                closed: closeChain,
              },
            ],
          }),
          true
        );
        appendLog('MLINE: Multiline created.', 'info');
      } else if (c.id === 'SPLINE' && c.points.length >= 2) {
        updateDocument(
          (prev) => ({
            ...prev,
            entities: [
              ...prev.entities,
              {
                ...baseProps,
                id: createId('spl'),
                type: 'spline',
                controlPoints: c.points,
                closed: closeChain,
              },
            ],
          }),
          true
        );
        appendLog('SPLINE: Spline created.', 'info');
      } else if (c.id === 'BOUNDARY' && c.points.length >= 3) {
        updateDocument(
          (prev) => ({
            ...prev,
            entities: [
              ...prev.entities,
              { ...baseProps, id: createId('bnd'), type: 'polyline', points: c.points, closed: true },
            ],
          }),
          true
        );
        appendLog('BOUNDARY: Closed boundary created.', 'info');
      } else if ((c.id === 'LEADER' || c.id === 'MLEADER') && c.points.length >= 2) {
        const pts = [...c.points];
        const isMulti = c.id === 'MLEADER';
        setTextModalPrompt({
          title: isMulti ? 'Multileader Callout Text' : 'Leader Note',
          defaultVal: 'DETAIL CALLOUT',
          onConfirm: (txt) => {
            updateDocument(
              (prev) => {
                const styleHeight =
                  prev.dimStyles.find((d) => d.id === prev.activeDimStyleId)?.textHeight ||
                  prev.dimStyles[0]?.textHeight ||
                  prev.textStyles[0]?.height ||
                  180;
                return {
                  ...prev,
                  entities: [
                    ...prev.entities,
                    {
                      ...baseProps,
                      id: createId('lead'),
                      type: 'leader',
                      points: pts,
                      text: txt,
                      textHeight: styleHeight,
                      isMulti,
                    },
                  ],
                };
              },
              true
            );
          },
        });
      } else if (c.id === 'ALIGN' && c.step >= 1 && c.points.length === 2) {
        const shift = sub(c.points[1], c.points[0]);
        const selSet = new Set(c.selectedIdsAtStart);
        updateDocument(
          (prev) => ({
            ...prev,
            entities: prev.entities.map((e) =>
              selSet.has(e.id) && !isLayerLocked(e.layerId) ? translateEntity(e, shift) : e
            ),
          }),
          true
        );
        appendLog(`ALIGN: Translated ${selSet.size} object(s) from 1st point pair.`, 'info');
      } else if (c.id === 'AREA' && c.points.length >= 3) {
        const area = polygonShoelaceArea(c.points);
        let perim = 0;
        for (let i = 0; i < c.points.length; i++) {
          perim += dist(c.points[i], c.points[(i + 1) % c.points.length]);
        }
        const areaStr = formatDualArea(area, doc.settings);
        const perimStr = formatDualLength(perim, doc.settings);
        const areaSummary = `Area = ${areaStr} | Perimeter = ${perimStr} | Vertices = ${c.points.length}`;
        appendLog(`AREA: ${areaSummary}`, 'info');
        setMeasureCopied(false);
        setMeasureResult({
          title: 'Measure Area & Perimeter',
          metrics: [
            { label: 'Area', value: areaStr },
            { label: 'Perimeter', value: perimStr },
            { label: 'Vertices', value: String(c.points.length) },
          ],
          copyText: areaSummary,
        });
      } else {
        appendLog(`${c.id}: Finished.`, 'info');
      }
      setActiveCommand(null);
    },
    [activeCommand, appendLog, baseEntityProps, confirmSelectionStep, doc.settings, isLayerLocked, updateDocument]
  );

  // Command Line text submission
  const handleCommandLineSubmit = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!activeCommand) {
        if (!trimmed) {
          startCommand(lastCommandId);
          return;
        }
        const resolved = resolveCommandInput(trimmed);
        if (resolved) {
          startCommand(resolved.id);
        } else {
          appendLog(`Unknown command "${trimmed}".`, 'error');
        }
        return;
      }

      const up = trimmed.toUpperCase();
      const c = activeCommand;
      if ((up === 'DONE' || trimmed === '') && isSelectionPhase(activeCommand)) {
        confirmSelectionStep();
        return;
      }

      if (trimmed === '') {
        finishMultiPointCommand(false);
        return;
      }
      if (up === 'C' || up === 'CLOSE') {
        finishMultiPointCommand(true);
        return;
      }
      if (up === 'U' || up === 'UNDO') {
        if (activeCommand.points.length > 0) {
          setActiveCommand({ ...activeCommand, points: activeCommand.points.slice(0, -1) });
        }
        return;
      }

      if (c && c.id === 'CIRCLE' && up === 'D') {
        const nextMode = c.textParam === 'D' ? 'R' : 'D';
        setActiveCommand({ ...c, textParam: nextMode });
        appendLog(`CIRCLE mode switched to ${nextMode === 'D' ? 'Diameter' : 'Radius'}.`, 'info');
        return;
      }
      if (c && c.id === 'ARC' && (up === '3P' || up === 'CE')) {
        const nextMode = up === '3P' ? '3P' : 'CSE';
        setActiveCommand({ ...c, textParam: nextMode, points: [] });
        appendLog(`ARC mode switched to ${nextMode === '3P' ? '3-Point' : 'Center-Start-End'}.`, 'info');
        return;
      }

      // Chamfer asymmetric D1,D2 pair input (e.g. "100,200")
      if (c.id === 'CHAMFER') {
        const pairMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
        if (pairMatch) {
          const d1 = parseFloat(pairMatch[1]);
          const d2 = parseFloat(pairMatch[2]);
          if (Number.isFinite(d1) && Number.isFinite(d2) && d1 >= 0 && d2 >= 0) {
            setActiveCommand({ ...c, numericParam: d1, numericParam2: d2 });
            appendLog(`CHAMFER distances set to D1=${d1}, D2=${d2}.`, 'info');
          } else {
            appendLog('CHAMFER: Chamfer distances must be non-negative.', 'error');
          }
          return;
        }
      }

      // Numeric parameter overrides for active commands
      const numVal = parseFloat(trimmed);
      if (/^-?\d+(?:\.\d+)?$/.test(trimmed) && Number.isFinite(numVal)) {
        if (c.id === 'CIRCLE' && c.points.length === 1) {
          if (numVal <= 0) {
            appendLog('CIRCLE: Radius/diameter must be greater than zero.', 'error');
            return;
          }
          handleCommandPoint({ x: c.points[0].x + numVal, y: c.points[0].y }, null);
          return;
        }
        if (c.id === 'ELLIPSE' && c.points.length === 2) {
          if (numVal <= 0) {
            appendLog('ELLIPSE: Minor axis radius must be greater than zero.', 'error');
            return;
          }
          const center = c.points[0];
          const maj = c.points[1];
          const majDir = dist(center, maj) > 1e-6 ? normalize(sub(maj, center)) : { x: 1, y: 0 };
          const minorPt = add(center, scaleVec(perp(majDir), numVal));
          handleCommandPoint(minorPt, null);
          return;
        }
        if (c.id === 'ARC' && c.textParam !== '3P' && c.points.length === 2) {
          if (Math.abs(numVal) < 1e-4) {
            appendLog('ARC: Sweep angle in degrees cannot be zero.', 'error');
            return;
          }
          const center = c.points[0];
          const start = c.points[1];
          const r = Math.max(0.5, dist(center, start));
          const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
          const sweepRad = degToRad(numVal);
          const rawEnd = startAngle + sweepRad;
          updateDocument(
            (prev) => ({
              ...prev,
              entities: [
                ...prev.entities,
                {
                  ...baseEntityProps(),
                  id: createId('arc'),
                  type: 'arc',
                  center,
                  radius: r,
                  startAngle: sweepRad >= 0 ? startAngle : rawEnd,
                  endAngle: sweepRad >= 0 ? rawEnd : startAngle,
                },
              ],
            }),
            true
          );
          appendLog(`ARC: Created ${numVal}° arc.`, 'info');
          setActiveCommand(null);
          return;
        }
        if (c.id === 'ROTATE' && c.points.length === 1) {
          const base = c.points[0];
          const selSet = new Set(c.selectedIdsAtStart);
          updateDocument(
            (prev) => ({
              ...prev,
              entities: prev.entities.map((e) =>
                selSet.has(e.id) && !isLayerLocked(e.layerId) ? rotateEntity(e, base, degToRad(numVal)) : e
              ),
            }),
            true
          );
          setActiveCommand(null);
          return;
        }
        if (c.id === 'SCALE' && (c.points.length === 1 || c.points.length === 2)) {
          if (numVal <= 0) {
            appendLog('SCALE: Factor/target length must be greater than zero.', 'error');
            return;
          }
          const base = c.points[0];
          const factor =
            c.points.length === 1
              ? Math.max(0.001, numVal)
              : Math.max(0.001, numVal / Math.max(1e-6, dist(base, c.points[1])));
          const selSet = new Set(c.selectedIdsAtStart);
          updateDocument(
            (prev) => ({
              ...prev,
              entities: prev.entities.map((e) =>
                selSet.has(e.id) && !isLayerLocked(e.layerId) ? scaleEntity(e, base, factor) : e
              ),
            }),
            true
          );
          appendLog(`SCALE: Scaled ${selSet.size} object(s) by factor ${factor.toFixed(4)}.`, 'info');
          setActiveCommand(null);
          return;
        }
        if (c.id === 'POLYGON' && c.points.length === 0) {
          setActiveCommand({ ...c, numericParam: Math.max(3, Math.round(numVal)) });
          appendLog(`POLYGON sides set to ${Math.max(3, Math.round(numVal))}.`, 'info');
          return;
        }
        if (
          c.id === 'OFFSET' ||
          c.id === 'FILLET' ||
          c.id === 'CHAMFER' ||
          c.id === 'LENGTHEN' ||
          c.id === 'HATCH' ||
          (c.id === 'MLINE' && c.points.length === 0)
        ) {
          if ((c.id === 'OFFSET' || c.id === 'HATCH' || c.id === 'MLINE') && numVal <= 0) {
            appendLog(`${c.id}: Value must be positive.`, 'error');
            return;
          }
          if ((c.id === 'FILLET' || c.id === 'CHAMFER') && numVal < 0) {
            appendLog(`${c.id}: Value cannot be negative.`, 'error');
            return;
          }
          setActiveCommand({ ...c, numericParam: numVal, numericParam2: numVal });
          appendLog(`${c.id} parameter set to ${numVal}.`, 'info');
          return;
        }
      }

      const lastPt =
        activeCommand.points.length > 0
          ? activeCommand.points[activeCommand.points.length - 1]
          : null;
      const effectiveCursor = snapResult ? snapResult.point : cursorWorld;
      const parsedPt = parseCoordinateInput(trimmed, lastPt, effectiveCursor, doc.settings);
      if (parsedPt) {
        handleCommandPoint(parsedPt, null);
      } else {
        appendLog(`Invalid coordinate or option "${trimmed}".`, 'error');
      }
    },
    [
      activeCommand,
      appendLog,
      baseEntityProps,
      confirmSelectionStep,
      cursorWorld,
      doc.settings,
      finishMultiPointCommand,
      handleCommandPoint,
      isLayerLocked,
      lastCommandId,
      snapResult,
      startCommand,
      updateDocument,
    ]
  );

  // Build transient preview entities & highlight IDs for crisp rubber-banding & hover feedback
  const { previewEntities, previewHighlightIds } = useMemo<{
    previewEntities: CadEntity[];
    previewHighlightIds: Set<string>;
  }>(() => {
    const empty = { previewEntities: [] as CadEntity[], previewHighlightIds: new Set<string>() };
    if (!activeCommand) return empty;
    const targetPt = snapResult ? snapResult.point : cursorWorld;
    const c = activeCommand;
    const base = {
      ...baseEntityProps(),
      color: '#38bdf8',
      linetype: 'Dashed' as const,
      id: '__preview__',
    };
    const highlights = new Set<string>();
    const pickTol = 13 / Math.max(1e-5, camera.zoom);

    if (c.id === 'LINE' && c.points.length >= 1) {
      return { previewEntities: [{ ...base, type: 'line', p1: c.points[c.points.length - 1], p2: targetPt }], previewHighlightIds: highlights };
    }
    if ((c.id === 'PLINE' || c.id === 'SPLINE' || c.id === 'LEADER' || c.id === 'MLEADER') && c.points.length >= 1) {
      return { previewEntities: [{ ...base, type: 'polyline', points: [...c.points, targetPt], closed: false }], previewHighlightIds: highlights };
    }
    if (c.id === 'BOUNDARY') {
      if (c.points.length === 0) {
        const matched = findSmallestEnclosingBoundary(cursorWorld, visibleEntities);
        if (matched && matched.boundary.length >= 3) {
          if (matched.sourceEntity) highlights.add(matched.sourceEntity.id);
          return {
            previewEntities: [{ ...base, color: '#38bdf8', type: 'polyline', points: matched.boundary, closed: true }],
            previewHighlightIds: highlights,
          };
        }
        return empty;
      }
      return { previewEntities: [{ ...base, type: 'polyline', points: [...c.points, targetPt], closed: c.points.length >= 2 }], previewHighlightIds: highlights };
    }
    if (c.id === 'HATCH') {
      const matched = findSmallestEnclosingBoundary(cursorWorld, visibleEntities);
      let boundary: Point2D[] = matched ? matched.boundary : [];
      if (matched?.sourceEntity) highlights.add(matched.sourceEntity.id);
      if (boundary.length < 3) {
        const hit = hitTestEntities(cursorWorld, visibleEntities, Math.max(pickTol, 14 / camera.zoom), doc.blocks);
        if (hit && !isLayerLocked(hit.layerId)) {
          if (hit.type === 'rect') boundary = getRectVertices(hit);
          else if (hit.type === 'polygon') boundary = getPolygonVertices(hit);
          else if ((hit.type === 'polyline' || hit.type === 'mline') && hit.closed) boundary = [...hit.points];
          else if (hit.type === 'circle') {
            for (let i = 0; i < 48; i++) boundary.push(polarPoint(hit.center, hit.radius, (i * Math.PI * 2) / 48));
          }
          if (boundary.length >= 3) highlights.add(hit.id);
        }
      }
      if (boundary.length >= 3) {
        const pat = (c.textParam as HatchPatternName) || 'ANSI31';
        const hatchScale = Math.max(10, c.numericParam || 200);
        return {
          previewEntities: [
            { ...createDefaultHatch(boundary, { ...baseEntityProps(), color: '#38bdf8' }, pat, hatchScale, 45), id: '__preview_hatch__' },
            { ...base, id: '__preview_hatch_bnd__', color: '#38bdf8', type: 'polyline', points: boundary, closed: true },
          ],
          previewHighlightIds: highlights,
        };
      }
      return empty;
    }
    if (c.id === 'MLINE' && c.points.length >= 1) {
      return { previewEntities: [{ ...base, type: 'mline', points: [...c.points, targetPt], offset: c.numericParam || 200, closed: false }], previewHighlightIds: highlights };
    }
    if (c.id === 'XLINE' && c.points.length === 1) {
      return { previewEntities: [{ ...base, type: 'xline', origin: c.points[0], direction: normalize(sub(targetPt, c.points[0])) }], previewHighlightIds: highlights };
    }
    if (c.id === 'RAY' && c.points.length === 1) {
      return { previewEntities: [{ ...base, type: 'ray', origin: c.points[0], direction: normalize(sub(targetPt, c.points[0])) }], previewHighlightIds: highlights };
    }
    if (c.id === 'CIRCLE' && c.points.length === 1) {
      const r = Math.max(0.5, c.textParam === 'D' ? dist(c.points[0], targetPt) / 2 : dist(c.points[0], targetPt));
      return { previewEntities: [{ ...base, type: 'circle', center: c.points[0], radius: r }], previewHighlightIds: highlights };
    }
    if (c.id === 'ELLIPSE') {
      if (c.points.length === 1) {
        return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
      }
      if (c.points.length === 2) {
        const center = c.points[0];
        const maj = c.points[1];
        return {
          previewEntities: [
            {
              ...base,
              type: 'ellipse',
              center,
              rx: Math.max(1, dist(center, maj)),
              ry: Math.max(1, dist(center, targetPt)),
              rotation: Math.atan2(maj.y - center.y, maj.x - center.x),
            },
          ],
          previewHighlightIds: highlights,
        };
      }
    }
    if (c.id === 'RECTANG' && c.points.length === 1) {
      return { previewEntities: [{ ...base, type: 'rect', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
    }
    if (c.id === 'ZOOM_WINDOW' && c.points.length === 1) {
      return { previewEntities: [{ ...base, color: '#facc15', type: 'rect', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
    }
    if (c.id === 'POLYGON' && c.points.length === 1) {
      return {
        previewEntities: [
          {
            ...base,
            type: 'polygon',
            center: c.points[0],
            radius: Math.max(1, dist(c.points[0], targetPt)),
            sides: c.numericParam || 6,
            rotation: Math.atan2(targetPt.y - c.points[0].y, targetPt.x - c.points[0].x),
            inscribed: true,
          },
        ],
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'ARC') {
      if (c.textParam === '3P') {
        if (c.points.length === 1) {
          return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
        }
        if (c.points.length === 2) {
          const arcSpec = arcAnglesFrom3Points(c.points[0], c.points[1], targetPt);
          if (arcSpec) {
            return {
              previewEntities: [
                {
                  ...base,
                  type: 'arc',
                  center: arcSpec.center,
                  radius: arcSpec.radius,
                  startAngle: arcSpec.startAngle,
                  endAngle: arcSpec.endAngle,
                },
              ],
              previewHighlightIds: highlights,
            };
          }
          return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
        }
      } else {
        if (c.points.length === 1) {
          return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
        }
        if (c.points.length === 2) {
          const center = c.points[0];
          const start = c.points[1];
          return {
            previewEntities: [
              {
                ...base,
                type: 'arc',
                center,
                radius: Math.max(0.5, dist(center, start)),
                startAngle: Math.atan2(start.y - center.y, start.x - center.x),
                endAngle: Math.atan2(targetPt.y - center.y, targetPt.x - center.x),
              },
            ],
            previewHighlightIds: highlights,
          };
        }
      }
    }
    if (c.id === 'OFFSET' && c.step === 1 && c.targetEntityIds[0]) {
      highlights.add(c.targetEntityIds[0]);
      const src = doc.entities.find((e) => e.id === c.targetEntityIds[0]);
      if (src) {
        const previewOff = offsetEntity(src, c.numericParam || 200, cursorWorld);
        if (previewOff) {
          return {
            previewEntities: [{ ...previewOff, id: '__preview_offset__', color: '#38bdf8', linetype: 'Dashed' }],
            previewHighlightIds: highlights,
          };
        }
      }
      return { previewEntities: [], previewHighlightIds: highlights };
    }
    if (c.id === 'TRIM') {
      const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (hit && !isLayerLocked(hit.layerId)) {
        if (hit.type === 'line') {
          const trimmed = trimLineAtPick(hit, cursorWorld, visibleEntities, doc.blocks);
          if (trimmed) {
            highlights.add(hit.id);
            return {
              previewEntities: trimmed.map((seg, i) => ({ ...seg, id: `__prev_tr_${i}`, color: '#22c55e', linetype: 'Dashed' })),
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'arc') {
          const trimmed = trimArcAtPick(hit, cursorWorld, visibleEntities, doc.blocks);
          if (trimmed) {
            highlights.add(hit.id);
            return {
              previewEntities: trimmed.map((seg, i) => ({ ...seg, id: `__prev_tr_${i}`, color: '#22c55e', linetype: 'Dashed' })),
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'circle') {
          const trimmed = trimCircleAtPick(hit, cursorWorld, visibleEntities, doc.blocks);
          if (trimmed) {
            highlights.add(hit.id);
            return {
              previewEntities: trimmed.map((seg, i) => ({ ...seg, id: `__prev_tr_${i}`, color: '#22c55e', linetype: 'Dashed' })),
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'xline' || hit.type === 'ray') {
          const trimmed = trimXLineOrRayAtPick(hit, cursorWorld, visibleEntities, doc.blocks);
          if (trimmed) {
            highlights.add(hit.id);
            return {
              previewEntities: trimmed.map((seg, i) => ({ ...seg, id: `__prev_tr_${i}`, color: '#22c55e', linetype: 'Dashed' })),
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'polyline') {
          const trimmed = trimPolylineAtPick(hit, cursorWorld, visibleEntities, doc.blocks);
          if (trimmed) {
            highlights.add(hit.id);
            return {
              previewEntities: trimmed.map((seg, i) => ({ ...seg, id: `__prev_tr_${i}`, color: '#22c55e', linetype: 'Dashed' })),
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'rect' || hit.type === 'polygon' || hit.type === 'mline') {
          const explodedLines = explodeEntity(hit, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
          let bestSeg: LineEntity | null = null;
          let bestD = Infinity;
          for (const seg of explodedLines) {
            const d = closestPointOnSegment(cursorWorld, seg.p1, seg.p2).distance;
            if (d < bestD) {
              bestD = d;
              bestSeg = seg;
            }
          }
          if (bestSeg) {
            const others = [
              ...visibleEntities.filter((e) => e.id !== hit.id),
              ...explodedLines.filter((s) => s.id !== bestSeg!.id),
            ];
            const trimmed = trimLineAtPick(bestSeg, cursorWorld, others, doc.blocks);
            if (trimmed) {
              highlights.add(hit.id);
              return {
                previewEntities: trimmed.map((seg, i) => ({ ...seg, id: `__prev_tr_${i}`, color: '#22c55e', linetype: 'Dashed' })),
                previewHighlightIds: highlights,
              };
            }
          }
        }
      }
      return empty;
    }
    if (c.id === 'EXTEND') {
      const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (hit && !isLayerLocked(hit.layerId)) {
        if (hit.type === 'line') {
          const extended = extendLineToBoundary(hit, cursorWorld, visibleEntities, doc.blocks);
          if (extended) {
            highlights.add(hit.id);
            return {
              previewEntities: [{ ...extended, id: '__prev_ext__', color: '#22c55e', linetype: 'Dashed' }],
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'arc') {
          const extended = extendArcToBoundary(hit, cursorWorld, visibleEntities, doc.blocks);
          if (extended) {
            highlights.add(hit.id);
            return {
              previewEntities: [{ ...extended, id: '__prev_ext__', color: '#22c55e', linetype: 'Dashed' }],
              previewHighlightIds: highlights,
            };
          }
        } else if (hit.type === 'polyline' && !hit.closed && hit.points.length >= 2) {
          const dStart = dist(cursorWorld, hit.points[0]);
          const lastIdx = hit.points.length - 1;
          const dEnd = dist(cursorWorld, hit.points[lastIdx]);
          const extendEndSide = dEnd <= dStart;
          const seg: LineEntity = {
            ...base,
            id: '__poly_end_seg__',
            type: 'line',
            p1: extendEndSide ? hit.points[lastIdx - 1] : hit.points[1],
            p2: extendEndSide ? hit.points[lastIdx] : hit.points[0],
          };
          const others = visibleEntities.filter((e) => e.id !== hit.id);
          const extended = extendLineToBoundary(seg, seg.p2, others, doc.blocks);
          if (extended) {
            highlights.add(hit.id);
            return {
              previewEntities: [{ ...extended, id: '__prev_ext__', color: '#22c55e', linetype: 'Dashed' }],
              previewHighlightIds: highlights,
            };
          }
        }
      }
      return empty;
    }
    if (c.id === 'LENGTHEN' && Math.abs(c.numericParam) >= 1e-4) {
      const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (hit && !isLayerLocked(hit.layerId)) {
        const lengthened = lengthenEntityByDelta(hit, cursorWorld, c.numericParam);
        if (lengthened) {
          highlights.add(hit.id);
          return {
            previewEntities: [
              {
                ...lengthened,
                id: '__prev_len__',
                color: c.numericParam >= 0 ? '#22c55e' : '#ef4444',
                linetype: 'Dashed',
              },
            ],
            previewHighlightIds: highlights,
          };
        }
      }
      return empty;
    }
    if (c.id === 'BREAK') {
      const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (hit && !isLayerLocked(hit.layerId)) {
        const bp =
          snapResult && dist(cursorWorld, snapResult.point) <= pickTol * 1.6
            ? snapResult.point
            : cursorWorld;
        const canBreak = Boolean(breakEntityAtPoint(hit, bp, doc.blocks)?.length);
        const arm = 10 / Math.max(1e-5, camera.zoom);
        const markerColor = canBreak ? '#facc15' : '#ef4444';
        if (canBreak) highlights.add(hit.id);
        return {
          previewEntities: [
            { ...base, id: '__brk_a__', color: markerColor, linetype: 'Continuous', type: 'line', p1: { x: bp.x - arm, y: bp.y - arm }, p2: { x: bp.x + arm, y: bp.y + arm } },
            { ...base, id: '__brk_b__', color: markerColor, linetype: 'Continuous', type: 'line', p1: { x: bp.x - arm, y: bp.y + arm }, p2: { x: bp.x + arm, y: bp.y - arm } },
          ],
          previewHighlightIds: highlights,
        };
      }
      return empty;
    }
    if (c.id === 'FILLET' || c.id === 'CHAMFER') {
      if (c.targetEntityIds[0]) highlights.add(c.targetEntityIds[0]);
      if (c.targetEntityIds.length === 1) {
        const ent1 = doc.entities.find((e) => e.id === c.targetEntityIds[0]);
        const segIdx1 = c.compoundSegIndices?.[0] ?? -1;
        const pick1 = c.pickPoints?.[0];
        const hit2 = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
        if (ent1 && hit2 && !isLayerLocked(hit2.layerId)) {
          const pickEdge = (ent: CadEntity, p: Point2D): { segIdx: number; line: LineEntity | null } => {
            if (ent.type === 'line') return { segIdx: -1, line: ent };
            if (ent.type === 'rect' || ent.type === 'polyline' || ent.type === 'polygon' || ent.type === 'mline') {
              const parts = explodeEntity(ent, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
              let bestIdx = -1;
              let bestD = Infinity;
              parts.forEach((seg, idx) => {
                const d = closestPointOnSegment(p, seg.p1, seg.p2).distance;
                if (d < bestD) {
                  bestD = d;
                  bestIdx = idx;
                }
              });
              return { segIdx: bestIdx, line: bestIdx >= 0 ? parts[bestIdx] : null };
            }
            return { segIdx: -1, line: null };
          };
          const parts1 = ent1.type === 'line' ? [ent1] : explodeEntity(ent1, doc.blocks).filter((e): e is LineEntity => e.type === 'line');
          const line1 = ent1.type === 'line' ? ent1 : parts1[segIdx1];
          const picked2 = pickEdge(hit2, cursorWorld);
          if (line1 && picked2.line && !(ent1.id === hit2.id && segIdx1 === picked2.segIdx)) {
            highlights.add(hit2.id);
            if (c.id === 'FILLET') {
              const res = filletLines(line1, picked2.line, Math.max(0, c.numericParam), pick1, cursorWorld);
              if (res) {
                const previewList: CadEntity[] = [
                  { ...res.line1, id: '__fil_1__', color: '#22c55e', linetype: 'Dashed' },
                  { ...res.line2, id: '__fil_2__', color: '#22c55e', linetype: 'Dashed' },
                ];
                if (res.arc) previewList.push({ ...res.arc, id: '__fil_arc__', color: '#22c55e', linetype: 'Dashed' });
                return { previewEntities: previewList, previewHighlightIds: highlights };
              }
            } else {
              const res = chamferLines(line1, picked2.line, Math.max(0, c.numericParam), Math.max(0, c.numericParam2), pick1, cursorWorld);
              if (res) {
                const previewList: CadEntity[] = [
                  { ...res.line1, id: '__cha_1__', color: '#22c55e', linetype: 'Dashed' },
                  { ...res.line2, id: '__cha_2__', color: '#22c55e', linetype: 'Dashed' },
                ];
                if (res.chamferLine) previewList.push({ ...res.chamferLine, id: '__cha_l__', color: '#22c55e', linetype: 'Dashed' });
                return { previewEntities: previewList, previewHighlightIds: highlights };
              }
            }
            return {
              previewEntities: [{ ...picked2.line, id: '__fc_err__', color: '#ef4444', linetype: 'Dashed' }],
              previewHighlightIds: highlights,
            };
          }
        }
      }
      return { previewEntities: [], previewHighlightIds: highlights };
    }
    if (c.id === 'INSERT' && c.textParam && doc.blocks[c.textParam]) {
      return {
        previewEntities: [
          {
            ...base,
            type: 'blockref',
            blockName: c.textParam,
            position: targetPt,
            scaleX: c.numericParam || 1,
            scaleY: c.numericParam || 1,
            rotation: c.numericParam2 || 0,
          },
        ],
        previewHighlightIds: highlights,
      };
    }
    if ((c.id === 'DIMLINEAR' || c.id === 'DIMALIGNED') && c.points.length === 2) {
      return {
        previewEntities: [
          {
            ...base,
            type: 'dimension',
            subtype: c.id === 'DIMLINEAR' ? 'linear' : 'aligned',
            p1: c.points[0],
            p2: c.points[1],
            textPos: targetPt,
            styleId: doc.activeDimStyleId,
          },
        ],
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'DIMANGULAR') {
      if (c.points.length === 1) {
        return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
      }
      if (c.points.length === 2) {
        return {
          previewEntities: [
            { ...base, id: '__preview_a__', type: 'line', p1: c.points[0], p2: c.points[1] },
            { ...base, id: '__preview_b__', type: 'line', p1: c.points[0], p2: targetPt },
          ],
          previewHighlightIds: highlights,
        };
      }
      if (c.points.length === 3) {
        return {
          previewEntities: [
            {
              ...base,
              type: 'dimension',
              subtype: 'angular',
              p1: c.points[1],
              p2: c.points[2],
              p3: c.points[0],
              textPos: targetPt,
              styleId: doc.activeDimStyleId,
            },
          ],
          previewHighlightIds: highlights,
        };
      }
    }
    if ((c.id === 'DIMRADIUS' || c.id === 'DIMDIAMETER' || c.id === 'DIMARC') && c.points.length >= 2) {
      return {
        previewEntities: [
          {
            ...base,
            type: 'dimension',
            subtype: c.id === 'DIMRADIUS' ? 'radius' : c.id === 'DIMDIAMETER' ? 'diameter' : 'arcLength',
            p1: c.points[0],
            p2: c.points[1],
            p3: c.points[2],
            textPos: targetPt,
            styleId: doc.activeDimStyleId,
          },
        ],
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'DIMORDINATE' && c.points.length === 1) {
      const p1 = c.points[0];
      const axis: 'X' | 'Y' = Math.abs(targetPt.x - p1.x) >= Math.abs(targetPt.y - p1.y) ? 'Y' : 'X';
      return {
        previewEntities: [
          {
            ...base,
            type: 'dimension',
            subtype: 'ordinate',
            p1,
            p2: targetPt,
            textPos: targetPt,
            ordinateAxis: axis,
            styleId: doc.activeDimStyleId,
          },
        ],
        previewHighlightIds: highlights,
      };
    }
    if ((c.id === 'MOVE' || c.id === 'COPY') && c.points.length === 1) {
      const delta = sub(targetPt, c.points[0]);
      const selSet = new Set(c.selectedIdsAtStart);
      return {
        previewEntities: doc.entities
          .filter((e) => selSet.has(e.id))
          .map((e) => ({ ...translateEntity(e, delta), id: `prev_${e.id}`, color: '#38bdf8' })),
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'ROTATE' && c.points.length === 1) {
      const ang = Math.atan2(targetPt.y - c.points[0].y, targetPt.x - c.points[0].x);
      const selSet = new Set(c.selectedIdsAtStart);
      return {
        previewEntities: doc.entities
          .filter((e) => selSet.has(e.id))
          .map((e) => ({ ...rotateEntity(e, c.points[0], ang), id: `prev_${e.id}`, color: '#38bdf8' })),
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'SCALE' && c.points.length === 2) {
      const basePt = c.points[0];
      const refLen = Math.max(1e-6, dist(basePt, c.points[1]));
      const factor = Math.max(0.01, dist(basePt, targetPt) / refLen);
      const selSet = new Set(c.selectedIdsAtStart);
      return {
        previewEntities: doc.entities
          .filter((e) => selSet.has(e.id))
          .map((e) => ({ ...scaleEntity(e, basePt, factor), id: `prev_${e.id}`, color: '#38bdf8' })),
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'MIRROR' && c.points.length === 1) {
      const m1 = c.points[0];
      const selSet = new Set(c.selectedIdsAtStart);
      return {
        previewEntities: [
          { ...base, color: '#facc15', type: 'line', p1: m1, p2: targetPt },
          ...doc.entities
            .filter((e) => selSet.has(e.id))
            .map((e) => ({ ...mirrorEntity(e, m1, targetPt), id: `prev_${e.id}`, color: '#38bdf8' })),
        ],
        previewHighlightIds: highlights,
      };
    }
    if (c.id === 'ALIGN' && c.step >= 1) {
      if (c.points.length === 1) {
        return { previewEntities: [{ ...base, color: '#facc15', type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
      }
      if (c.points.length === 2) {
        return { previewEntities: [{ ...base, color: '#facc15', type: 'line', p1: c.points[0], p2: c.points[1] }], previewHighlightIds: highlights };
      }
      if (c.points.length === 3) {
        const [s1, d1, s2] = c.points;
        const d2 = targetPt;
        const srcLen = dist(s1, s2);
        const dstLen = dist(d1, d2);
        const a1 = srcLen > 1e-5 ? Math.atan2(s2.y - s1.y, s2.x - s1.x) : 0;
        const a2 = dstLen > 1e-5 ? Math.atan2(d2.y - d1.y, d2.x - d1.x) : a1;
        const rotAng = a2 - a1;
        const scaleFac = c.textParam === 'SCALE' && srcLen > 1e-4 && dstLen > 1e-4 ? dstLen / srcLen : 1;
        const shift = sub(d1, s1);
        const selSet = new Set(c.selectedIdsAtStart);
        return {
          previewEntities: [
            { ...base, id: '__align_p1__', color: '#facc15', type: 'line', p1: s1, p2: d1 },
            { ...base, id: '__align_p2__', color: '#facc15', type: 'line', p1: s2, p2: d2 },
            ...doc.entities
              .filter((e) => selSet.has(e.id))
              .map((e) => {
                let t = rotateEntity(e, s1, rotAng);
                if (Math.abs(scaleFac - 1) > 1e-6) t = scaleEntity(t, s1, scaleFac);
                return { ...translateEntity(t, shift), id: `prev_${e.id}`, color: '#38bdf8' };
              }),
          ],
          previewHighlightIds: highlights,
        };
      }
    }
    if (c.id === 'STRETCH') {
      if (c.points.length === 1) {
        return { previewEntities: [{ ...base, color: '#22c55e', type: 'rect', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
      }
      if (c.points.length === 2) {
        return { previewEntities: [{ ...base, color: '#22c55e', type: 'rect', p1: c.points[0], p2: c.points[1] }], previewHighlightIds: highlights };
      }
      if (c.points.length === 3) {
        const box: BBox = {
          minX: Math.min(c.points[0].x, c.points[1].x),
          minY: Math.min(c.points[0].y, c.points[1].y),
          maxX: Math.max(c.points[0].x, c.points[1].x),
          maxY: Math.max(c.points[0].y, c.points[1].y),
        };
        const delta = sub(targetPt, c.points[2]);
        return {
          previewEntities: doc.entities
            .filter((e) => entityIntersectsBox(e, box, doc.blocks))
            .map((e) => ({ ...stretchEntity(e, box, delta), id: `prev_${e.id}`, color: '#38bdf8' })),
          previewHighlightIds: highlights,
        };
      }
    }
    if (c.id === 'DIST' && c.points.length === 1) {
      return { previewEntities: [{ ...base, color: '#22c55e', type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
    }
    if (c.id === 'AREA' && c.points.length >= 1) {
      return {
        previewEntities: [
          {
            ...base,
            color: '#22c55e',
            type: 'polyline',
            points: [...c.points, targetPt],
            closed: c.points.length >= 2,
          },
        ],
        previewHighlightIds: highlights,
      };
    }
    return empty;
  }, [activeCommand, baseEntityProps, camera.zoom, cursorWorld, doc.activeDimStyleId, doc.blocks, doc.entities, isLayerLocked, snapResult, visibleEntities]);

  const cursorSpec = useMemo(
    () =>
      getCommandCursorSpec(
        activeCommand?.id ?? null,
        activeCommand?.step ?? 0,
        activeCommand?.points.length ?? 0
      ),
    [activeCommand]
  );

  // Render Loop (RAF-coalesced so panning/zooming massive DWG files stays silky 60fps)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const rafId = window.requestAnimationFrame(() => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderCadViewport(ctx, rect.width, rect.height, dpr, doc, camera, {
        selectedIds,
        hoveredId,
        highlightIds: previewHighlightIds,
        cursorWorld,
        cursorScreen,
        snapResult,
        selectionBox,
        previewEntities,
        basePoint:
          activeCommand && activeCommand.points.length > 0
            ? activeCommand.points[activeCommand.points.length - 1]
            : null,
        hotGrip,
        showCrosshair:
          cursorSpec.mode === 'pan' && resolvedPlatform !== 'phone' && !touchCrosshairMode
            ? false
            : resolvedPlatform !== 'phone' || touchCrosshairMode || Boolean(touchAnchorScreen),
        touchAnchorScreen,
        touchCrosshairMode,
        searchHighlightWorld,
        cursorMode: cursorSpec.mode,
        activeCommandId: activeCommand?.id ?? null,
        cursorBadge: cursorSpec.badge,
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    activeCommand,
    camera,
    cursorScreen,
    cursorSpec,
    cursorWorld,
    doc,
    hotGrip,
    hoveredId,
    previewEntities,
    previewHighlightIds,
    resolvedPlatform,
    searchHighlightWorld,
    selectedIds,
    selectionBox,
    snapResult,
    touchAnchorScreen,
    touchCrosshairMode,
    windowWidth,
  ]);

  // Global keyboard shortcuts (ESC, Ctrl+N, Ctrl+F, Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+C, Ctrl+V, Delete, F1/F3/F7/F8/F9/F10/F11/F12)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if (e.key === 'Escape') {
        setContextMenu(null);
        setSearchHighlightWorld(null);
        if (findBarOpen) {
          setFindBarOpen(false);
          return;
        }
        if (textModalPrompt || arrayModalOpen || activeModal) {
          setTextModalPrompt(null);
          setArrayModalOpen(false);
          setActiveModal(null);
          return;
        }
        if (activeCommand) {
          setActiveCommand(null);
          appendLog('Command cancelled (*Cancel*).', 'info');
        } else {
          setMeasureResult(null);
          setSelectedIds(new Set());
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewDwgTab();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindBarOpen(true);
        window.setTimeout(() => findInputRef.current?.focus(), 20);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        startCommand('SAVE');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setActiveModal('print');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !inInput) {
        e.preventDefault();
        setSelectedIds(new Set(visibleEntities.map((ent) => ent.id)));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !inInput) {
        setClipboard(doc.entities.filter((ent) => selectedIds.has(ent.id)));
        appendLog(`Copied ${selectedIds.size} object(s) to clipboard.`, 'info');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !inInput && clipboard.length > 0) {
        const pasted = clipboard.map((ent) => ({
          ...translateEntity(ent, { x: 400, y: -400 }),
          id: createId(ent.type),
        }));
        updateDocument((prev) => ({ ...prev, entities: [...prev.entities, ...pasted] }), true);
        setSelectedIds(new Set(pasted.map((p) => p.id)));
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput && selectedIds.size > 0) {
        e.preventDefault();
        startCommand('ERASE');
        return;
      }
      const isSpace = e.key === ' ' || e.code === 'Space';
      if ((e.key === 'Enter' || isSpace) && !inInput && !activeModal && !textModalPrompt && !arrayModalOpen) {
        e.preventDefault();
        setContextMenu(null);
        if (target && target.tagName === 'BUTTON') {
          target.blur();
        }
        if (activeCommand) {
          finishMultiPointCommand(false);
        } else {
          startCommand(lastCommandId);
        }
        return;
      }

      // CAD Function Key Shortcuts
      const toggle = (k: 'osnap' | 'grid' | 'ortho' | 'snap' | 'polar' | 'otrack' | 'dynInput') => {
        e.preventDefault();
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, [k]: !prev.settings[k] },
          }),
          false
        );
      };
      if (e.key === 'F1') {
        e.preventDefault();
        setActiveModal((m) => (m === 'tool_guide' ? null : 'tool_guide'));
        return;
      }
      if (e.key === 'F3') toggle('osnap');
      if (e.key === 'F7') toggle('grid');
      if (e.key === 'F8') toggle('ortho');
      if (e.key === 'F9') toggle('snap');
      if (e.key === 'F10') toggle('polar');
      if (e.key === 'F11') toggle('otrack');
      if (e.key === 'F12') toggle('dynInput');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeCommand,
    activeModal,
    appendLog,
    arrayModalOpen,
    clipboard,
    createNewDwgTab,
    doc.entities,
    findBarOpen,
    finishMultiPointCommand,
    handleRedo,
    handleUndo,
    lastCommandId,
    selectedIds,
    startCommand,
    textModalPrompt,
    updateDocument,
    visibleEntities,
  ]);

  // Pointer & Canvas Event Handlers
  const getCanvasPoint = (clientX: number, clientY: number): Point2D => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const TOUCH_CURSOR_OFFSET_PX = 108; // >= 1 CSS inch (96px+) above fingertip for unobstructed CAD aiming

  const getTouchCursorPoint = (scr: Point2D): Point2D => {
    if (!touchCrosshairMode) return scr;
    const h = canvasRef.current?.clientHeight || 640;
    const w = canvasRef.current?.clientWidth || 400;
    // Default: lift 108px strictly above fingertip; only flip below if near the very top edge
    const targetY =
      scr.y >= TOUCH_CURSOR_OFFSET_PX + 12
        ? scr.y - TOUCH_CURSOR_OFFSET_PX
        : Math.min(h - 14, scr.y + TOUCH_CURSOR_OFFSET_PX);
    const targetX = Math.max(12, Math.min(w - 12, scr.x));
    return { x: targetX, y: targetY };
  };

  const updatePointerAndSnap = (scr: Point2D, hitPx = 10) => {
    setCursorScreen(scr);
    const w = screenToWorld(scr, camera);
    setCursorWorld(w);
    const lastPt =
      activeCommand && activeCommand.points.length > 0
        ? activeCommand.points[activeCommand.points.length - 1]
        : null;
    const snap = resolveSnapPoint(
      w,
      visibleEntities,
      doc.settings,
      Math.max(14, hitPx + 4) / camera.zoom,
      lastPt,
      [],
      doc.blocks
    );
    setSnapResult(snap);

    if (!activeCommand || isSelectionPhase(activeCommand) || PICK_TARGET_COMMANDS.has(activeCommand.id)) {
      const hit = hitTestEntities(w, visibleEntities, hitPx / camera.zoom, doc.blocks);
      setHoveredId(hit?.id || null);
    } else {
      setHoveredId(null);
    }
    return { w, snap };
  };

  const applyBoxSelectionRange = (
    startScr: Point2D,
    endScr: Point2D,
    keepExisting: boolean
  ) => {
    const w1 = screenToWorld(startScr, camera);
    const w2 = screenToWorld(endScr, camera);
    const box: BBox = {
      minX: Math.min(w1.x, w2.x),
      minY: Math.min(w1.y, w2.y),
      maxX: Math.max(w1.x, w2.x),
      maxY: Math.max(w1.y, w2.y),
    };
    const isCrossing = endScr.x < startScr.x;
    const matched = visibleEntities.filter((ent) =>
      isCrossing ? entityIntersectsBox(ent, box, doc.blocks) : entityInsideBox(ent, box, doc.blocks)
    );
    const next = new Set(keepExisting ? selectedIds : []);
    for (const m of matched) next.add(m.id);
    setSelectedIds(next);
    if (activeCommand && isSelectionPhase(activeCommand)) {
      setActiveCommand({ ...activeCommand, selectedIdsAtStart: Array.from(next) });
    }
    appendLog(
      `${isCrossing ? 'Crossing' : 'Window'} Box: selected ${matched.length} object(s) (${next.size} total).`,
      'info'
    );
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    setContextMenu(null);
    const scr = getCanvasPoint(e.clientX, e.clientY);

    // Middle click or active PAN tool -> Pan viewport
    if (e.button === 1 || (e.button === 0 && activeCommand?.id === 'PAN')) {
      e.preventDefault();
      panStateRef.current = { active: true, lastX: scr.x, lastY: scr.y };
      setIsPanning(true);
      return;
    }

    if (e.button !== 0) return;

    const { w, snap } = updatePointerAndSnap(scr);
    const resolvedPt = snap ? snap.point : w;

    // If in object-selection phase of a Modify/Block/Join/Array command, support click OR drag selection box
    if (activeCommand && isSelectionPhase(activeCommand)) {
      const hit = hitTestEntities(w, visibleEntities, 11 / camera.zoom, doc.blocks);
      if (hit) {
        const next = new Set(selectedIds);
        if (next.has(hit.id)) next.delete(hit.id);
        else next.add(hit.id);
        setSelectedIds(next);
        setActiveCommand({ ...activeCommand, selectedIdsAtStart: Array.from(next) });
      } else {
        setSelectionBox({ startScreen: scr, currentScreen: scr });
      }
      return;
    }

    // If an active CAD command is running, handle point input
    if (activeCommand) {
      handleCommandPoint(resolvedPt, snap, 12, w);
      return;
    }

    // Check if clicking an Object Grip on currently selected entities (disabled in FastView mode to protect geometry)
    if (workspaceMode !== 'fastview' && selectedIds.size > 0 && selectedIds.size <= 35) {
      for (const ent of doc.entities) {
        if (!selectedIds.has(ent.id) || isLayerLocked(ent.layerId)) continue;
        const grips = getEntityGrips(ent);
        for (let gi = 0; gi < grips.length; gi++) {
          const gs = worldToScreen(grips[gi], camera);
          if (Math.hypot(gs.x - scr.x, gs.y - scr.y) <= 8) {
            gripDragRef.current = { active: true, entityId: ent.id, gripIndex: gi, snapshotDoc: doc };
            setHotGrip({ entityId: ent.id, gripIndex: gi });
            return;
          }
        }
      }
    }

    // Otherwise hit-test entity or start Window / Crossing selection box
    const hit = hitTestEntities(w, visibleEntities, 10 / camera.zoom, doc.blocks);
    if (hit) {
      const additive = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode;
      setSelectedIds((prev) => {
        const next = new Set(additive ? prev : []);
        if (additive && prev.has(hit.id)) next.delete(hit.id);
        else next.add(hit.id);
        return next;
      });
    } else {
      setSelectionBox({ startScreen: scr, currentScreen: scr });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    const scr = getCanvasPoint(e.clientX, e.clientY);

    if (panStateRef.current.active) {
      const dx = scr.x - panStateRef.current.lastX;
      const dy = scr.y - panStateRef.current.lastY;
      panStateRef.current.lastX = scr.x;
      panStateRef.current.lastY = scr.y;
      setCamera((c) => ({ ...c, panX: c.panX + dx, panY: c.panY + dy }));
      return;
    }

    const { w, snap } = updatePointerAndSnap(scr);

    if (gripDragRef.current?.active) {
      const targetPt = snap ? snap.point : w;
      const { entityId, gripIndex } = gripDragRef.current;
      setDoc((prev) => ({
        ...prev,
        entities: syncAssociativeDimensions(
          prev.entities.map((ent) => (ent.id === entityId ? updateEntityGrip(ent, gripIndex, targetPt) : ent))
        ),
      }));
      return;
    }

    // Highlight hovered grip handle when idle so user gets instant AutoCAD hot-grip feedback
    if (!activeCommand && workspaceMode !== 'fastview' && selectedIds.size > 0 && selectedIds.size <= 35) {
      let foundGrip: { entityId: string; gripIndex: number } | null = null;
      for (const ent of doc.entities) {
        if (!selectedIds.has(ent.id) || isLayerLocked(ent.layerId)) continue;
        const grips = getEntityGrips(ent);
        for (let gi = 0; gi < grips.length; gi++) {
          const gs = worldToScreen(grips[gi], camera);
          if (Math.hypot(gs.x - scr.x, gs.y - scr.y) <= 8) {
            foundGrip = { entityId: ent.id, gripIndex: gi };
            break;
          }
        }
        if (foundGrip) break;
      }
      if (
        (foundGrip?.entityId ?? null) !== (hotGrip?.entityId ?? null) ||
        (foundGrip?.gripIndex ?? -1) !== (hotGrip?.gripIndex ?? -1)
      ) {
        setHotGrip(foundGrip);
      }
    } else if (hotGrip && !selectionBox) {
      setHotGrip(null);
    }

    if (selectionBox) {
      setSelectionBox({ ...selectionBox, currentScreen: scr });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    if (panStateRef.current.active) {
      panStateRef.current.active = false;
      setIsPanning(false);
      return;
    }

    if (gripDragRef.current?.active) {
      const snapDoc = gripDragRef.current.snapshotDoc;
      gripDragRef.current = null;
      setHotGrip(null);
      setUndoStack((u) => [...u.slice(-(MAX_UNDO - 1)), snapDoc]);
      setRedoStack([]);
      setIsDirty(true);
      return;
    }

    if (selectionBox) {
      const movedPx = Math.hypot(
        selectionBox.currentScreen.x - selectionBox.startScreen.x,
        selectionBox.currentScreen.y - selectionBox.startScreen.y
      );
      if (movedPx < 4) {
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey && !multiSelectMode && !isSelectionPhase(activeCommand)) {
          setSelectedIds(new Set());
        }
      } else {
        const keepExisting = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode || isSelectionPhase(activeCommand);
        applyBoxSelectionRange(selectionBox.startScreen, selectionBox.currentScreen, keepExisting);
      }
      setSelectionBox(null);
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeCommand) return;
    const scr = getCanvasPoint(e.clientX, e.clientY);
    const w = screenToWorld(scr, camera);
    const hit = hitTestEntities(w, visibleEntities, 16 / camera.zoom, doc.blocks);
    if (hit && (hit.type === 'text' || hit.type === 'mtext' || hit.type === 'leader' || hit.type === 'dimension')) {
      setSelectedIds(new Set([hit.id]));
      openEditTextForEntity(hit);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const scr = getCanvasPoint(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.14 : 0.87;
    zoomByFactor(factor, scr);
  };

  // Multi-touch support (Pinch-to-Zoom, Two-Finger Pan, 1-inch Offset Touch Aiming, Box Select, Long-Press Menu)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    setContextMenu(null);
    if (e.touches.length >= 2) {
      if (touchStateRef.current.longPressTimer) {
        window.clearTimeout(touchStateRef.current.longPressTimer);
        touchStateRef.current.longPressTimer = null;
      }
      setSelectionBox(null);
      setTouchAnchorScreen(null);
      touchStateRef.current.wasMultiTouch = true;
      touchStateRef.current.boxActive = false;
      const p1 = getCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
      const p2 = getCanvasPoint(e.touches[1].clientX, e.touches[1].clientY);
      touchStateRef.current.pinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      touchStateRef.current.lastMid = midpoint(p1, p2);
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const scr = getCanvasPoint(touch.clientX, touch.clientY);
      const targetScr = getTouchCursorPoint(scr);
      const enableBox = Boolean(
        touchBoxSelectMode ||
          (!activeCommand && !touchCrosshairMode) ||
          (isSelectionPhase(activeCommand) && !touchCrosshairMode)
      );

      touchStateRef.current = {
        pinchDist: null,
        lastMid: null,
        longPressTimer: null,
        moved: false,
        wasMultiTouch: false,
        longPressTriggered: false,
        startScr: scr,
        lastScr: scr,
        boxActive: enableBox,
      };

      setTouchAnchorScreen(touchCrosshairMode ? scr : null);
      updatePointerAndSnap(targetScr, 22);

      if (!enableBox) {
        touchStateRef.current.longPressTimer = window.setTimeout(() => {
          if (!touchStateRef.current.moved && !touchStateRef.current.wasMultiTouch) {
            touchStateRef.current.longPressTriggered = true;
            setTouchAnchorScreen(null);
            setContextMenu({ x: touch.clientX, y: touch.clientY });
          }
        }, 560);
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length >= 2) {
      touchStateRef.current.wasMultiTouch = true;
      touchStateRef.current.moved = true;
      touchStateRef.current.boxActive = false;
      setSelectionBox(null);
      setTouchAnchorScreen(null);
      if (touchStateRef.current.longPressTimer) {
        window.clearTimeout(touchStateRef.current.longPressTimer);
        touchStateRef.current.longPressTimer = null;
      }
      const p1 = getCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
      const p2 = getCanvasPoint(e.touches[1].clientX, e.touches[1].clientY);
      const newDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const mid = midpoint(p1, p2);
      if (touchStateRef.current.pinchDist && touchStateRef.current.lastMid) {
        const dx = mid.x - touchStateRef.current.lastMid.x;
        const dy = mid.y - touchStateRef.current.lastMid.y;
        const factor = newDist / Math.max(10, touchStateRef.current.pinchDist);
        setCamera((cam) => {
          const newZoom = Math.max(1e-7, Math.min(10000, cam.zoom * factor));
          const ratio = newZoom / cam.zoom;
          return {
            zoom: newZoom,
            panX: mid.x - (mid.x - cam.panX) * ratio + dx,
            panY: mid.y - (mid.y - cam.panY) * ratio + dy,
          };
        });
      }
      touchStateRef.current.pinchDist = newDist;
      touchStateRef.current.lastMid = mid;
      return;
    }

    if (e.touches.length === 1 && !touchStateRef.current.wasMultiTouch) {
      const scr = getCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
      touchStateRef.current.lastScr = scr;
      const start = touchStateRef.current.startScr;
      const dragDist = start ? dist(start, scr) : 0;
      if (dragDist > 6) {
        touchStateRef.current.moved = true;
        if (touchStateRef.current.longPressTimer) {
          window.clearTimeout(touchStateRef.current.longPressTimer);
          touchStateRef.current.longPressTimer = null;
        }
      }

      const targetScr = getTouchCursorPoint(scr);
      setTouchAnchorScreen(touchCrosshairMode ? scr : null);
      updatePointerAndSnap(targetScr, 22);

      if (touchStateRef.current.boxActive && start && dragDist > 8) {
        const boxStart = touchCrosshairMode ? getTouchCursorPoint(start) : start;
        setSelectionBox({ startScreen: boxStart, currentScreen: targetScr });
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    lastTouchEndAtRef.current = Date.now();
    if (touchStateRef.current.longPressTimer) {
      window.clearTimeout(touchStateRef.current.longPressTimer);
      touchStateRef.current.longPressTimer = null;
    }
    if (e.touches.length > 0) {
      if (e.touches.length < 2) {
        touchStateRef.current.pinchDist = null;
        touchStateRef.current.lastMid = null;
      }
      return;
    }

    touchStateRef.current.pinchDist = null;
    touchStateRef.current.lastMid = null;
    setTouchAnchorScreen(null);

    if (touchStateRef.current.wasMultiTouch || touchStateRef.current.longPressTriggered) {
      touchStateRef.current.wasMultiTouch = false;
      touchStateRef.current.longPressTriggered = false;
      touchStateRef.current.boxActive = false;
      setSelectionBox(null);
      return;
    }

    if (selectionBox) {
      const movedPx = Math.hypot(
        selectionBox.currentScreen.x - selectionBox.startScreen.x,
        selectionBox.currentScreen.y - selectionBox.startScreen.y
      );
      if (movedPx >= 8) {
        const keepExisting = multiSelectMode || isSelectionPhase(activeCommand);
        applyBoxSelectionRange(selectionBox.startScreen, selectionBox.currentScreen, keepExisting);
        setSelectionBox(null);
        setTouchBoxSelectMode(false);
        touchStateRef.current.boxActive = false;
        return;
      }
      setSelectionBox(null);
    }

    const touch = e.changedTouches[0];
    if (!touch) return;
    const scr = getCanvasPoint(touch.clientX, touch.clientY);
    const canPick = touchCrosshairMode || !touchStateRef.current.moved;
    if (!canPick) {
      touchStateRef.current.boxActive = false;
      return;
    }

    const targetScr = getTouchCursorPoint(scr);
    const { w, snap } = updatePointerAndSnap(targetScr, 22);
    const pt = snap ? snap.point : w;

    if (activeCommand && isSelectionPhase(activeCommand)) {
      const hit = hitTestEntities(w, visibleEntities, 22 / camera.zoom, doc.blocks);
      if (hit) {
        const next = new Set(selectedIds);
        if (next.has(hit.id)) next.delete(hit.id);
        else next.add(hit.id);
        setSelectedIds(next);
        setActiveCommand({ ...activeCommand, selectedIdsAtStart: Array.from(next) });
      }
    } else if (activeCommand) {
      handleCommandPoint(pt, snap, 22, w);
    } else {
      const hit = hitTestEntities(w, visibleEntities, 22 / camera.zoom, doc.blocks);
      if (hit) {
        if (multiSelectMode) {
          setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(hit.id)) next.delete(hit.id);
            else next.add(hit.id);
            return next;
          });
        } else {
          setSelectedIds(new Set([hit.id]));
        }
      } else if (!multiSelectMode) {
        setSelectedIds(new Set());
      }
    }
    setTouchBoxSelectMode(false);
    touchStateRef.current.boxActive = false;
  };

  const applyImportedDocument = useCallback(
    (loaded: DrawingDocument) => {
      saveRecentFile(loaded);
      const canReuseEmptyDwgTab =
        !isDirtyRef.current &&
        docRef.current.entities.length === 0 &&
        docRef.current.metadata.filename.toLowerCase().endsWith('.dwg');

      if (canReuseEmptyDwgTab) {
        docRef.current = loaded;
        undoStackRef.current = [];
        redoStackRef.current = [];
        isDirtyRef.current = false;
        setDoc(loaded);
        setUndoStack([]);
        setRedoStack([]);
        setSelectedIds(new Set());
        setActiveCommand(null);
        setSearchHighlightWorld(null);
        setIsDirty(false);
      } else {
        const newTab: DrawingTab = {
          id: createId('tab'),
          doc: loaded,
          undoStack: [],
          redoStack: [],
          isDirty: false,
          camera: { panX: 400, panY: 300, zoom: 0.1 },
          selectedIds: [],
        };
        setTabs((prev) => [...snapshotCurrentTabIntoTabs(prev), newTab]);
        restoreTabState(newTab);
      }
      setFindBarOpen(false);
      window.setTimeout(() => zoomExtents(loaded), 35);
    },
    [restoreTabState, snapshotCurrentTabIntoTabs, zoomExtents]
  );

  const importFileObject = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      setImportingLabel(`Loading "${file.name}"...`);
      // Yield a paint frame so the loading banner displays smoothly before heavy WASM/DXF parsing
      await new Promise<void>((resolve) => window.setTimeout(resolve, 16));
      try {
        const buf = await file.arrayBuffer();
        const headerBytes = new Uint8Array(buf, 0, Math.min(6, buf.byteLength));
        const hasDwgMagic =
          headerBytes.length >= 4 &&
          headerBytes[0] === 0x41 && // 'A'
          headerBytes[1] === 0x43 && // 'C'
          headerBytes[2] === 0x31 && // '1'
          headerBytes[3] === 0x30;   // '0'

        if (lower.endsWith('.dwg') || hasDwgMagic) {
          appendLog(`Parsing AutoCAD binary "${file.name}" via LibreDWG WASM...`, 'command');
          const report = await importFromDwg(buf, file.name);
          if (report.document) {
            applyImportedDocument(report.document);
            appendLog(
              `Imported DWG "${file.name}" (${report.dwgVersion || 'DWG'}): ${report.importedEntities} entities, ${report.importedLayers} layers, ${report.importedBlocks} blocks.`,
              'info'
            );
            if (report.importedEntities === 0) {
              appendLog(
                `Warning: "${file.name}" contains 0 renderable 2D entities in Model/Paper Space (may contain unsupported 3D solids or external XREFs).`,
                'error'
              );
            }
            if (report.warnings.length > 0) {
              appendLog(report.warnings.join(' '), 'error');
            }
          }
          return;
        }

        if (lower.endsWith('.dxf')) {
          let report: DxfConversionReport & { dwgVersion?: string };
          if (isBinaryDxf(buf)) {
            appendLog(`Parsing Binary DXF "${file.name}" via LibreDWG WASM...`, 'command');
            report = await importDxfViaLibreDwg(buf, file.name);
          } else {
            const text = new TextDecoder('utf-8').decode(buf);
            report = importFromDxf(text, file.name);
            if (report.importedEntities === 0 && text.trim().length > 0) {
              try {
                const fallback = await importDxfViaLibreDwg(text, file.name);
                if (fallback.importedEntities > 0) report = fallback;
              } catch {
                // Keep primary ASCII DXF report
              }
            }
          }
          if (report.document) {
            applyImportedDocument(report.document);
            appendLog(
              `Imported DXF "${file.name}": ${report.importedEntities} entities, ${report.importedLayers} layers, ${report.importedBlocks} blocks.`,
              'info'
            );
            if (report.warnings.length > 0) {
              appendLog(report.warnings.join(' '), 'error');
            }
          }
          return;
        }

        if (lower.endsWith('.svg')) {
          const text = await file.text();
          const report = importFromSvg(text, file.name);
          if (report.document) {
            applyImportedDocument(report.document);
            appendLog(
              `Imported SVG "${file.name}": ${report.importedEntities} vector entities, ${report.importedLayers} layer(s).`,
              'info'
            );
          }
          return;
        }

        const text = await file.text();
        const loaded = parseNativeDocument(text);
        applyImportedDocument(loaded);
        appendLog(`Opened "${file.name}" (${loaded.entities.length} entities).`, 'info');
      } catch (err) {
        appendLog(`Failed to open "${file.name}": ${(err as Error).message}`, 'error');
      } finally {
        setImportingLabel(null);
      }
    },
    [appendLog, applyImportedDocument]
  );

  // File Open / Export handlers
  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importFileObject(file);
    e.target.value = '';
  };

  const handleConvertDwgSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      appendLog(`Converting "${file.name}" to AutoCAD .DXF...`, 'command');
      const buf = await file.arrayBuffer();
      const dxfBytes = await convertDwgToDxf(buf);
      const copy = new Uint8Array(dxfBytes.byteLength);
      copy.set(dxfBytes);
      const blob = new Blob([copy.buffer], { type: 'application/dxf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${file.name.replace(/\.dwg$/i, '')}.dxf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      appendLog(`Converted "${file.name}" → "${a.download}" cleanly.`, 'info');
    } catch (err) {
      appendLog(`DWG conversion failed: ${(err as Error).message}`, 'error');
    }
    e.target.value = '';
  };

  const handleExportDxf = () => startCommand('DXFOUT');
  const handleExportSvg = () => startCommand('SVGOUT');
  const handleExportPng = () => startCommand('PNGOUT');

  const loadTemplate = (key: 'dwg' | 'building' | 'blank' | 'flange' | 'railway') => {
    if (key === 'dwg') {
      createNewDwgTab();
      return;
    }
    const next =
      key === 'building'
        ? createBuildingPlanDocument()
        : key === 'flange'
          ? createMechanicalFlangeDocument()
          : key === 'railway'
            ? createRailwayLayoutDocument()
            : createBlankMetricDocument();
    applyImportedDocument(next);
    setWorkspaceMode('edit');
    appendLog(`Loaded template: ${next.metadata.templateName || next.metadata.filename}`, 'info');
  };

  const findMatches = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ entityId: string; label: string; worldPos: Point2D }> = [];
    for (const ent of visibleEntities) {
      if (ent.type === 'text' || ent.type === 'mtext') {
        if (ent.text.toLowerCase().includes(q)) {
          results.push({ entityId: ent.id, label: ent.text.replace(/\s+/g, ' ').slice(0, 48), worldPos: ent.position });
        }
      } else if (ent.type === 'leader') {
        if (ent.text.toLowerCase().includes(q)) {
          const pos = ent.points[ent.points.length - 1] || ent.points[0] || { x: 0, y: 0 };
          results.push({ entityId: ent.id, label: ent.text.replace(/\s+/g, ' ').slice(0, 48), worldPos: pos });
        }
      } else if (ent.type === 'dimension') {
        const style = doc.dimStyles.find((s) => s.id === ent.styleId) || doc.dimStyles[0];
        const display = style
          ? formatDimensionText(ent, style, doc.settings.units, doc.settings)
          : (ent.overrideText || '');
        if (display.toLowerCase().includes(q)) {
          const geom = getDimensionGeometry(ent);
          results.push({ entityId: ent.id, label: display, worldPos: geom.textCenter || ent.textPos });
        }
      } else if (ent.type === 'blockref') {
        const blk = doc.blocks[ent.blockName];
        if (blk) {
          for (const child of blk.entities) {
            if (child.type === 'text' || child.type === 'mtext') {
              if (child.text.toLowerCase().includes(q)) {
                const tr = transformEntityForBlock(child, ent, blk.basePoint);
                const pos = tr.type === 'text' || tr.type === 'mtext' ? tr.position : ent.position;
                results.push({ entityId: ent.id, label: child.text.replace(/\s+/g, ' ').slice(0, 48), worldPos: pos });
              }
            }
          }
        }
      }
    }
    return results;
  }, [doc.blocks, doc.dimStyles, doc.settings, findQuery, visibleEntities]);

  const jumpToFindMatch = useCallback(
    (index: number) => {
      if (findMatches.length === 0) return;
      const wrapped = ((index % findMatches.length) + findMatches.length) % findMatches.length;
      setFindMatchIndex(wrapped);
      const match = findMatches[wrapped];
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const zoom = Math.max(cameraRef.current.zoom, Math.min(2, rect.width / 3500));
        setCamera({
          zoom,
          panX: rect.width / 2 - match.worldPos.x * zoom,
          panY: rect.height / 2 + match.worldPos.y * zoom,
        });
      }
      setSearchHighlightWorld(match.worldPos);
      setSelectedIds(new Set([match.entityId]));
    },
    [findMatches]
  );

  useEffect(() => {
    if (!findBarOpen) return;
    if (findQuery.trim().length > 0 && findMatches.length > 0) {
      setFindMatchIndex(0);
      const first = findMatches[0];
      setSearchHighlightWorld(first.worldPos);
    } else if (findQuery.trim().length === 0) {
      setSearchHighlightWorld(null);
    }
  }, [findBarOpen, findMatches, findQuery]);

  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
  const isModelSpace = !activeLayout || activeLayout.isModel;

  return (
    <div className="flex flex-col w-full h-full bg-[#1b1e24] text-[#e2e6ee] overflow-hidden">
      {/* Hidden File Inputs for Open/Import & DWG->DXF Converter */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".cadmaster,.json,.dxf,.dwg,.svg,*/*"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={dwgConvertInputRef}
        type="file"
        accept=".dwg,*/*"
        onChange={handleConvertDwgSelected}
        className="hidden"
      />

      {/* Crash Recovery Banner */}
      {recoveryDoc && (
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#f59e0b]/15 border-b border-[#f59e0b]/40 text-xs text-[#fde68a]">
          <span>
            Autosave recovery snapshot found for <strong>{recoveryDoc.metadata.filename}</strong> ({recoveryDoc.entities.length} entities).
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setDoc(recoveryDoc);
                setRecoveryDoc(null);
                zoomExtents(recoveryDoc);
                appendLog('Recovered autosaved drawing.', 'info');
              }}
              className="px-2 py-0.5 bg-[#f59e0b] text-[#0f172a] font-semibold rounded"
            >
              Restore
            </button>
            <button
              onClick={() => setRecoveryDoc(null)}
              className="px-2 py-0.5 bg-[#2a313e] text-[#cbd5e1] rounded"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Top Classic Menu Bar & Standard Toolbar */}
      <TopChrome
        doc={doc}
        isDirty={isDirty}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        activeCommand={activeCommand?.id || null}
        platformMode={platformMode}
        resolvedPlatform={resolvedPlatform}
        onChangePlatformMode={(mode) => {
          setPlatformMode(mode);
          if (mode === 'phone' || mode === 'tablet') {
            setTouchCrosshairMode(true);
          }
        }}
        onExecuteCommand={startCommand}
        onFileAction={(act) => {
          if (act === 'new') loadTemplate('blank');
          if (act === 'new_dwg') createNewDwgTab();
          if (act === 'templates') setActiveModal('templates');
          if (act === 'open') startCommand('OPEN');
          if (act === 'close_tab') closeTab(activeTabId);
          if (act === 'save') startCommand('SAVE');
          if (act === 'saveas') startCommand('SAVEAS');
          if (act === 'export_dxf') handleExportDxf();
          if (act === 'export_svg') handleExportSvg();
          if (act === 'export_png') handleExportPng();
          if (act === 'dwg_info') setActiveModal('dwg_notice');
          if (act === 'print') setActiveModal('print');
        }}
        onEditAction={(act) => {
          if (act === 'undo') handleUndo();
          if (act === 'redo') handleRedo();
          if (act === 'cut_clip' && selectedIds.size > 0) {
            setClipboard(doc.entities.filter((e) => selectedIds.has(e.id)));
            updateDocument(
              (prev) => ({
                ...prev,
                entities: prev.entities.filter((e) => !selectedIds.has(e.id) || isLayerLocked(e.layerId)),
              }),
              true
            );
            setSelectedIds(new Set());
          }
          if (act === 'copy_clip') setClipboard(doc.entities.filter((e) => selectedIds.has(e.id)));
          if (act === 'paste_clip' && clipboard.length > 0) {
            const pasted = clipboard.map((e) => ({
              ...translateEntity(e, { x: 400, y: -400 }),
              id: createId(e.type),
            }));
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, ...pasted] }), true);
            setSelectedIds(new Set(pasted.map((p) => p.id)));
          }
          if (act === 'select_all') setSelectedIds(new Set(visibleEntities.map((e) => e.id)));
          if (act === 'deselect') setSelectedIds(new Set());
        }}
        onSetActiveLayer={(layerId) =>
          updateDocument((prev) => ({ ...prev, activeLayerId: layerId }), false)
        }
        onOpenModal={(m) => setActiveModal(m)}
        onTogglePanelTab={(tab) => {
          setRightTab(tab);
          setShowRightPanels(true);
        }}
        onCreateBlock={() => startCommand('BLOCK')}
        showRightPanels={showRightPanels}
        onToggleRightPanels={() => setShowRightPanels((v) => !v)}
        multiSelectMode={multiSelectMode}
        selectedCount={selectedIds.size}
        onToggleMultiSelect={() => setMultiSelectMode((v) => !v)}
        workspaceMode={workspaceMode}
        onToggleWorkspaceMode={toggleWorkspaceMode}
        onOpenFind={() => startCommand('FIND')}
        onCycleBgColor={cycleBackgroundColor}
        isModelSpace={isModelSpace}
        onToggleModelPaper={() => {
          const nextId = isModelSpace ? 'layout1' : 'model';
          updateDocument((prev) => ({ ...prev, activeLayoutId: nextId }), false);
        }}
        onCustomizeToolbar={(tab) => openCustomizeToolbar(tab)}
        toolbarVisibility={{
          draw: toolbarConfig.draw.visible,
          modify: toolbarConfig.modify.visible,
          dimension: toolbarConfig.dimension.visible,
        }}
        onToggleToolbarVisibility={(tab) =>
          setToolbarConfig((prev) => ({
            ...prev,
            [tab]: { ...prev[tab], visible: !prev[tab].visible },
          }))
        }
        onShowAllToolbars={() =>
          setToolbarConfig((prev) => ({
            draw: { ...prev.draw, visible: true },
            modify: { ...prev.modify, visible: true },
            dimension: { ...prev.dimension, visible: true },
          }))
        }
        onResetToolbars={() => setToolbarConfig(getDefaultToolbarConfig())}
      />

      {/* DWG FastView Multi-Drawing Tabs Strip */}
      <div className="flex items-center justify-between gap-1 px-1.5 h-7 bg-[#151820] border-b border-[#2b313d] shrink-0 overflow-x-auto cad-scroll">
        <div className="flex items-center gap-1 min-w-0">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                className={`group flex items-center gap-1.5 pl-2.5 pr-1 h-5.5 rounded-t text-[11px] border transition-colors shrink-0 max-w-[200px] ${
                  active
                    ? 'bg-[#252b36] border-[#38bdf8]/60 border-b-[#252b36] text-white font-medium'
                    : 'bg-[#1b2029] border-transparent text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#222834]'
                }`}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => switchToTab(tab.id)}
                  className="truncate text-left flex items-center gap-1"
                  title={`${tab.doc.metadata.filename} (${tab.doc.entities.length} objects)`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      tab.doc.metadata.filename.toLowerCase().endsWith('.dwg')
                        ? 'bg-[#38bdf8]'
                        : 'bg-[#94a3b8]'
                    }`}
                  />
                  <span className="truncate">{tab.doc.metadata.filename}</span>
                  {tab.isDirty && <span className="text-[#facc15] font-bold">*</span>}
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => closeTab(tab.id)}
                  title="Close Drawing Tab"
                  className="w-4 h-4 rounded-sm flex items-center justify-center text-[#64748b] hover:text-white hover:bg-[#3a4354]"
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => createNewDwgTab()}
            title="New Drawing (Ctrl+N)"
            aria-label="New Drawing"
            className="w-6 h-5.5 flex items-center justify-center rounded bg-[#38bdf8]/15 hover:bg-[#38bdf8]/25 border border-[#38bdf8]/40 text-[#38bdf8] shrink-0"
          >
            <FilePlus size={14} />
          </button>
        </div>

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleWorkspaceMode}
          className={`hidden sm:flex items-center gap-1 px-2 h-5 rounded text-[10px] font-semibold border whitespace-nowrap shrink-0 ${
            workspaceMode === 'fastview'
              ? 'bg-[#22c55e]/15 border-[#22c55e]/60 text-[#4ade80]'
              : 'bg-[#1e242e] border-[#343c4a] text-[#94a3b8] hover:text-white'
          }`}
        >
          {workspaceMode === 'fastview' ? <Eye size={11} /> : <Edit3 size={11} />}
          <span>{workspaceMode === 'fastview' ? 'DWG FastView Mode' : 'CAD Edit Mode'}</span>
        </button>
      </div>

      {/* Main CAD Workspace Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT-SIDE CUSTOMIZABLE VERTICAL TOOLBARS (Desktop & Tablet in CAD Edit Mode) */}
        {resolvedPlatform !== 'phone' && workspaceMode !== 'fastview' && (
          <div className="flex shrink-0">
            {(['draw', 'modify', 'dimension'] as ToolbarId[])
              .filter((id) => toolbarConfig[id].visible && toolbarConfig[id].dock === 'left')
              .map((id) => (
                <VerticalToolbarColumn
                  key={id}
                  toolbarId={id}
                  title={toolbarConfig[id].title}
                  tools={id === 'draw' ? DRAW_TOOLS : id === 'modify' ? MODIFY_TOOLS : DIMENSION_TOOLS}
                  config={toolbarConfig[id]}
                  activeCommand={activeCommand?.id || null}
                  onSelectCommand={startCommand}
                  side="left"
                  compactTouch={resolvedPlatform === 'tablet'}
                  onOpenCustomize={openCustomizeToolbar}
                  onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                />
              ))}
          </div>
        )}

        {/* CENTRAL MODEL / PAPER SPACE */}
        <div
          className="flex-1 flex flex-col min-w-0 min-h-0 relative"
          onDragOver={(e) => {
            if (e.dataTransfer?.types?.includes('Files')) {
              e.preventDefault();
              setIsDragOverFile(true);
            }
          }}
          onDragLeave={() => setIsDragOverFile(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOverFile(false);
            const dropped = e.dataTransfer?.files?.[0];
            if (dropped) {
              void importFileObject(dropped);
            }
          }}
        >
          {resolvedPlatform !== 'phone' && workspaceMode !== 'fastview' &&
            (['draw', 'modify', 'dimension'] as ToolbarId[])
              .filter((id) => toolbarConfig[id].visible && toolbarConfig[id].dock === 'top')
              .map((id) => (
                <HorizontalToolbarStrip
                  key={`top_${id}`}
                  toolbarId={id}
                  config={toolbarConfig[id]}
                  tools={id === 'draw' ? DRAW_TOOLS : id === 'modify' ? MODIFY_TOOLS : DIMENSION_TOOLS}
                  activeCommand={activeCommand?.id || null}
                  onSelectCommand={startCommand}
                  onOpenCustomize={openCustomizeToolbar}
                />
              ))}
          <div
            ref={containerRef}
            className="flex-1 relative overflow-hidden"
            style={{ backgroundColor: doc.settings.backgroundColor || '#000000' }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!activeCommand && canvasRef.current) {
                const scr = getCanvasPoint(e.clientX, e.clientY);
                const w = screenToWorld(scr, camera);
                const hit = hitTestEntities(w, visibleEntities, 14 / camera.zoom, doc.blocks);
                if (hit && !selectedIds.has(hit.id)) {
                  setSelectedIds(new Set([hit.id]));
                }
              }
              setContextMenu({ x: e.clientX, y: e.clientY });
            }}
          >
            {saveToast && (
              <div
                className={`pointer-events-auto absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded border shadow-xl flex items-center gap-2 text-xs font-medium ${
                  saveToast.kind === 'error'
                    ? 'bg-[#2a1519]/95 border-[#ef4444]/60 text-[#fecaca]'
                    : 'bg-[#11241d]/95 border-[#22c55e]/60 text-[#bbf7d0]'
                }`}
              >
                {saveToast.kind === 'success' && <Check size={13} className="text-[#4ade80] shrink-0" />}
                <span>{saveToast.message}</span>
                <button
                  type="button"
                  onClick={() => setSaveToast(null)}
                  className="text-current/70 hover:text-current ml-1"
                  aria-label="Dismiss save notice"
                >
                  <X size={12} />
                </button>
              </div>
            )}
            {importingLabel && (
              <div className="pointer-events-none absolute inset-0 z-30 bg-black/65 flex items-center justify-center">
                <div className="px-4 py-2.5 rounded-md bg-[#161a21] border border-[#38bdf8]/60 shadow-xl flex items-center gap-2.5 text-xs font-medium text-[#e2e8f0]">
                  <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-[#38bdf8] border-t-transparent animate-spin" />
                  <span>{importingLabel}</span>
                </div>
              </div>
            )}
            {isDragOverFile && (
              <div className="pointer-events-none absolute inset-3 z-30 rounded-md border-2 border-dashed border-[#38bdf8] bg-[#0f172a]/70 flex items-center justify-center">
                <div className="px-4 py-2 rounded bg-[#161a21] border border-[#38bdf8] text-xs font-semibold text-[#38bdf8]">
                  Drop .DWG, .DXF, .SVG, or .CADMASTER file to open
                </div>
              </div>
            )}
            <canvas
              ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={() => {
                setCursorScreen(null);
                setHoveredId(null);
                setSnapResult(null);
                if (!gripDragRef.current?.active) {
                  setHotGrip(null);
                }
                if (panStateRef.current.active) {
                  panStateRef.current.active = false;
                  setIsPanning(false);
                }
              }}
              onDoubleClick={handleCanvasDoubleClick}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              style={
                !isPanning &&
                cursorSpec.mode === 'pickbox' &&
                (resolvedPlatform === 'phone' || cursorScreen === null)
                  ? { cursor: PICKBOX_SVG_CURSOR }
                  : undefined
              }
              className={`w-full h-full block cad-canvas-surface ${
                isPanning
                  ? 'cursor-grabbing'
                  : cursorSpec.mode === 'pan'
                    ? 'cursor-grab'
                    : resolvedPlatform !== 'phone' && cursorScreen !== null
                      ? 'cursor-none'
                      : cursorSpec.mode === 'zoom'
                        ? 'cursor-zoom-in'
                        : cursorSpec.mode === 'text'
                          ? 'cursor-text'
                          : 'cursor-crosshair'
              }`}
            />

            {/* Floating Selection Quick Action Strip (Enhanced Single & Multi-Select) */}
            {!activeCommand && selectedIds.size > 0 && selectionHudSummary && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className={`absolute top-2.5 z-20 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#161a21]/92 border border-[#38bdf8]/45 shadow-lg text-xs ${
                  resolvedPlatform === 'phone'
                    ? 'left-2.5 right-14 justify-start'
                    : 'left-1/2 -translate-x-1/2 max-w-[95%] justify-center'
                }`}
              >
                <span className="font-mono-cad font-semibold text-[#38bdf8] whitespace-nowrap px-1">
                  {selectedIds.size} Selected
                </span>
                {selectionHudSummary.totalEffectiveArea > 0 && (
                  <span className="font-mono-cad text-[11px] text-[#4ade80] bg-[#1e293b] px-1.5 py-0.5 rounded whitespace-nowrap">
                    Area {formatDualArea(selectionHudSummary.totalEffectiveArea, doc.settings)}
                  </span>
                )}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setMultiSelectMode((v) => !v)}
                  className={`min-h-[30px] px-2 rounded text-[11px] font-medium border whitespace-nowrap ${
                    multiSelectMode
                      ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc]'
                      : 'bg-[#252b36] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                  }`}
                >
                  Multi
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setTouchBoxSelectMode((v) => !v)}
                  className={`min-h-[30px] px-2 rounded text-[11px] font-medium border whitespace-nowrap ${
                    touchBoxSelectMode
                      ? 'bg-[#facc15] text-[#0f172a] border-[#fef08a]'
                      : 'bg-[#252b36] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                  }`}
                >
                  Box
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setSelectedIds(new Set(visibleEntities.map((ent) => ent.id)))}
                  className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#e2e8f0] text-[11px] hover:bg-[#313948] whitespace-nowrap"
                >
                  All
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => startCommand('SELECTSIMILAR')}
                  className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#e2e8f0] text-[11px] hover:bg-[#313948] whitespace-nowrap"
                >
                  Similar
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    setSelectedIds((prev) => {
                      const next = new Set<string>();
                      for (const ent of visibleEntities) {
                        if (!prev.has(ent.id)) next.add(ent.id);
                      }
                      return next;
                    })
                  }
                  className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#e2e8f0] text-[11px] hover:bg-[#313948] whitespace-nowrap"
                >
                  Invert
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (resolvedPlatform === 'phone') {
                      setMobileSheet('properties');
                    } else {
                      setRightTab('properties');
                      setShowRightPanels(true);
                    }
                  }}
                  className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#38bdf8] text-[11px] font-medium hover:bg-[#313948] whitespace-nowrap"
                >
                  Props
                </button>
                {selectedIds.size >= 2 && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => runJoinForIds(Array.from(selectedIds))}
                    className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#fde68a] text-[11px] hover:bg-[#313948] whitespace-nowrap"
                  >
                    Join
                  </button>
                )}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => startCommand('MOVE')}
                  className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#e2e8f0] text-[11px] hover:bg-[#313948] whitespace-nowrap"
                >
                  Move
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => startCommand('COPY')}
                  className="min-h-[30px] px-2 rounded bg-[#252b36] border border-[#3a4354] text-[#e2e8f0] text-[11px] hover:bg-[#313948] whitespace-nowrap"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => startCommand('ERASE')}
                  className="min-h-[30px] px-2 rounded bg-[#332025] border border-[#7f1d1d] text-[#fca5a5] text-[11px] hover:bg-[#4c262d] whitespace-nowrap"
                >
                  Erase
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setSelectedIds(new Set())}
                  className="min-h-[30px] px-2 rounded bg-[#1f242d] border border-[#323a48] text-[#94a3b8] text-[11px] hover:text-white whitespace-nowrap"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Dismissible On-Canvas Measure Result Card (DIST / AREA / ID) */}
            {measureResult && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="absolute bottom-2.5 left-2.5 z-20 max-w-[300px] rounded-md bg-[#161a21]/95 border border-[#22c55e]/60 shadow-xl p-2.5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#2a313f] pb-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[#4ade80]">
                    <Ruler size={13} />
                    <span>{measureResult.title}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        void navigator.clipboard?.writeText(measureResult.copyText);
                        setMeasureCopied(true);
                        window.setTimeout(() => setMeasureCopied(false), 1600);
                      }}
                      title="Copy measurement"
                      className="px-1.5 py-0.5 rounded bg-[#232934] border border-[#3a4354] text-[#cbd5e1] hover:text-white flex items-center gap-1 text-[10px]"
                    >
                      {measureCopied ? <Check size={11} className="text-[#4ade80]" /> : <Copy size={11} />}
                      {measureCopied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setMeasureResult(null)}
                      title="Dismiss"
                      className="p-0.5 rounded text-[#94a3b8] hover:text-white hover:bg-[#2a313f]"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono-cad text-[11px]">
                  {measureResult.metrics.map((m) => (
                    <div key={m.label} className="flex items-center justify-between gap-1.5">
                      <span className="text-[#94a3b8]">{m.label}:</span>
                      <span className="text-white font-semibold tabular-nums">{m.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Crisp On-Canvas Active Command HUD (Desktop & Tablet, plus Quick Param Controls on all screens) */}
            {activeCommand && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className={`absolute top-2.5 z-20 flex flex-col items-center gap-1 ${
                  resolvedPlatform === 'phone' ? 'left-2.5 right-14 max-w-[calc(100%-4.5rem)]' : 'left-1/2 -translate-x-1/2 max-w-[92%]'
                }`}
              >
                {resolvedPlatform !== 'phone' && (
                <div className="flex items-center gap-2.5 px-3 py-1.5 rounded bg-[#161a21]/92 border border-[#38bdf8]/55 shadow-lg text-xs">
                  <span className="text-[#e2e8f0] truncate max-w-[440px]">
                    {activePromptInfo.prompt}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {isSelectionPhase(activeCommand) && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => confirmSelectionStep()}
                        className="px-2 py-0.5 rounded bg-[#38bdf8] text-[#0f172a] text-[11px] font-semibold hover:bg-[#7dd3fc] whitespace-nowrap"
                      >
                        Done ({activeCommand.selectedIdsAtStart.length})
                      </button>
                    )}
                    {activeCommand.points.length > 0 && ['LINE', 'PLINE', 'MLINE', 'SPLINE', 'BOUNDARY', 'AREA'].includes(activeCommand.id) && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() =>
                          setActiveCommand((prev) =>
                            prev && prev.points.length > 0 ? { ...prev, points: prev.points.slice(0, -1) } : prev
                          )
                        }
                        className="px-2 py-0.5 rounded bg-[#272e3b] border border-[#3e4758] text-[#e2e8f0] text-[11px] hover:bg-[#323b4c] whitespace-nowrap"
                      >
                        Undo Pt
                      </button>
                    )}
                    {activeCommand.points.length >= 3 && ['LINE', 'PLINE', 'MLINE', 'SPLINE'].includes(activeCommand.id) && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => finishMultiPointCommand(true)}
                        className="px-2 py-0.5 rounded bg-[#272e3b] border border-[#3e4758] text-[#fde68a] text-[11px] hover:bg-[#323b4c] whitespace-nowrap"
                      >
                        Close
                      </button>
                    )}
                    {!isSelectionPhase(activeCommand) &&
                      ((activeCommand.id === 'LINE' && activeCommand.points.length >= 2) ||
                        (activeCommand.id === 'AREA' && activeCommand.points.length >= 3) ||
                        (activeCommand.id === 'ALIGN' && activeCommand.step >= 1 && activeCommand.points.length === 2) ||
                        (['PLINE', 'MLINE', 'SPLINE', 'LEADER', 'MLEADER', 'BOUNDARY', 'COPY'].includes(activeCommand.id) &&
                          activeCommand.points.length >= 1)) && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => finishMultiPointCommand(false)}
                          className="px-2 py-0.5 rounded bg-[#38bdf8] text-[#0f172a] text-[11px] font-semibold hover:bg-[#7dd3fc] whitespace-nowrap"
                        >
                          {activeCommand.id === 'AREA' ? 'Compute' : activeCommand.id === 'ALIGN' ? 'Move (2pt)' : 'Finish'}
                        </button>
                      )}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowHudGuide((v) => !v)}
                      title="Show / hide step-by-step usage steps for this command"
                      className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                        showHudGuide
                          ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc]'
                          : 'bg-[#272e3b] text-[#cbd5e1] border-[#3e4758] hover:text-white'
                      }`}
                    >
                      ?
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setActiveCommand(null);
                        appendLog('Command cancelled (*Cancel*).', 'info');
                      }}
                      className="px-2 py-0.5 rounded bg-[#332025] border border-[#7f1d1d] text-[#fca5a5] text-[11px] hover:bg-[#4c262d] whitespace-nowrap"
                    >
                      Esc
                    </button>
                  </div>
                </div>
                )}

                {/* Inline Friendly Parameter Bar for Parameterized Commands */}
                {(['OFFSET', 'FILLET', 'CHAMFER', 'LENGTHEN', 'POLYGON', 'MLINE', 'HATCH', 'CIRCLE', 'ARC'].includes(activeCommand.id) ||
                  (activeCommand.id === 'ALIGN' && activeCommand.step >= 1) ||
                  (activeCommand.id === 'ROTATE' && activeCommand.step >= 1 && activeCommand.points.length === 1) ||
                  (activeCommand.id === 'SCALE' && activeCommand.step >= 1 && activeCommand.points.length >= 1)) && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded bg-[#141820]/95 border border-[#3e4758] text-[11px] shadow">
                    {['OFFSET', 'FILLET', 'CHAMFER', 'LENGTHEN', 'POLYGON', 'MLINE', 'HATCH'].includes(activeCommand.id) && (
                      <>
                        <span className="text-[#94a3b8]">
                          {activeCommand.id === 'POLYGON'
                            ? 'Sides:'
                            : activeCommand.id === 'FILLET'
                              ? 'Radius:'
                              : activeCommand.id === 'CHAMFER'
                                ? 'D1:'
                                : activeCommand.id === 'MLINE'
                                  ? 'Width:'
                                  : activeCommand.id === 'LENGTHEN'
                                    ? 'Delta:'
                                    : activeCommand.id === 'HATCH'
                                      ? 'Scale:'
                                      : 'Dist:'}
                        </span>
                        <input
                          type="number"
                          value={activeCommand.numericParam}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val)) {
                              setActiveCommand((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      numericParam: prev.id === 'POLYGON' ? Math.max(3, Math.round(val)) : val,
                                      numericParam2: prev.id === 'CHAMFER' ? prev.numericParam2 : val,
                                    }
                                  : prev
                              );
                            }
                          }}
                          className="w-16 px-1.5 py-0.5 rounded bg-[#0f1318] border border-[#3a4354] text-white font-mono-cad text-[11px]"
                        />
                        {activeCommand.id === 'CHAMFER' && (
                          <>
                            <span className="text-[#94a3b8]">D2:</span>
                            <input
                              type="number"
                              value={activeCommand.numericParam2}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val)) {
                                  setActiveCommand((prev) => (prev ? { ...prev, numericParam2: val } : prev));
                                }
                              }}
                              className="w-16 px-1.5 py-0.5 rounded bg-[#0f1318] border border-[#3a4354] text-white font-mono-cad text-[11px]"
                            />
                          </>
                        )}
                        {activeCommand.id === 'HATCH' ? (
                          (['ANSI31', 'ANSI32', 'GRID', 'CROSS', 'BRICK', 'DOTS', 'SOLID'] as const).map((pat) => (
                            <button
                              key={pat}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() =>
                                setActiveCommand((prev) => (prev ? { ...prev, textParam: pat } : prev))
                              }
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-cad ${
                                (activeCommand.textParam || 'ANSI31') === pat
                                  ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                  : 'bg-[#252a34] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                              }`}
                            >
                              {pat}
                            </button>
                          ))
                        ) : (
                          (activeCommand.id === 'POLYGON'
                            ? [3, 4, 5, 6, 8, 12]
                            : activeCommand.id === 'FILLET' || activeCommand.id === 'CHAMFER'
                              ? [0, 50, 100, 150, 300]
                              : activeCommand.id === 'LENGTHEN'
                                ? [-200, 100, 200, 500, 1000]
                                : [100, 200, 500, 1000]
                          ).map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() =>
                                setActiveCommand((prev) =>
                                  prev ? { ...prev, numericParam: preset, numericParam2: preset } : prev
                                )
                              }
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-cad ${
                                activeCommand.numericParam === preset
                                  ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                  : 'bg-[#252a34] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                              }`}
                            >
                              {preset}
                            </button>
                          ))
                        )}
                      </>
                    )}
                    {activeCommand.id === 'CIRCLE' && (
                      <>
                        <span className="text-[#94a3b8]">Method:</span>
                        {[
                          { id: 'R', label: 'Center-Radius' },
                          { id: 'D', label: 'Center-Diameter' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) => (prev ? { ...prev, textParam: m.id } : prev))
                            }
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                              (activeCommand.textParam || 'R') === m.id
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#252a34] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'ARC' && (
                      <>
                        <span className="text-[#94a3b8]">Method:</span>
                        {[
                          { id: 'CSE', label: 'Center-Start-End' },
                          { id: '3P', label: '3-Point Arc' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) => (prev ? { ...prev, textParam: m.id, points: [] } : prev))
                            }
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                              (activeCommand.textParam || 'CSE') === m.id
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#252a34] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'ALIGN' && activeCommand.step >= 1 && (
                      <>
                        <span className="text-[#94a3b8]">Alignment:</span>
                        {[
                          { id: 'NOSCALE', label: 'Move + Rotate' },
                          { id: 'SCALE', label: 'Move + Rotate + Scale' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) => (prev ? { ...prev, textParam: m.id } : prev))
                            }
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                              (activeCommand.textParam || 'NOSCALE') === m.id
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#252a34] text-[#cbd5e1] border-[#3a4354] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'ROTATE' && activeCommand.step >= 1 && activeCommand.points.length === 1 && (
                      <>
                        <span className="text-[#94a3b8]">Quick Angle:</span>
                        {[45, 90, 180, -90].map((deg) => (
                          <button
                            key={deg}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              const base = activeCommand.points[0];
                              const selSet = new Set(activeCommand.selectedIdsAtStart);
                              updateDocument(
                                (prev) => ({
                                  ...prev,
                                  entities: prev.entities.map((ent) =>
                                    selSet.has(ent.id) && !isLayerLocked(ent.layerId)
                                      ? rotateEntity(ent, base, degToRad(deg))
                                      : ent
                                  ),
                                }),
                                true
                              );
                              setActiveCommand(null);
                              appendLog(`ROTATE: Rotated ${selSet.size} object(s) by ${deg}°.`, 'info');
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#252a34] border border-[#3a4354] text-[#e2e8f0] hover:bg-[#38bdf8] hover:text-[#0f172a] font-mono-cad text-[10px]"
                          >
                            {deg}°
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'SCALE' && activeCommand.step >= 1 && activeCommand.points.length >= 1 && (
                      <>
                        <span className="text-[#94a3b8]">Quick Factor:</span>
                        {[0.5, 1.5, 2, 10].map((fac) => (
                          <button
                            key={fac}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              const base = activeCommand.points[0];
                              const selSet = new Set(activeCommand.selectedIdsAtStart);
                              updateDocument(
                                (prev) => ({
                                  ...prev,
                                  entities: prev.entities.map((ent) =>
                                    selSet.has(ent.id) && !isLayerLocked(ent.layerId)
                                      ? scaleEntity(ent, base, fac)
                                      : ent
                                  ),
                                }),
                                true
                              );
                              setActiveCommand(null);
                              appendLog(`SCALE: Scaled ${selSet.size} object(s) by ${fac}x.`, 'info');
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#252a34] border border-[#3a4354] text-[#e2e8f0] hover:bg-[#38bdf8] hover:text-[#0f172a] font-mono-cad text-[10px]"
                          >
                            {fac}×
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                )}

                {showHudGuide &&
                  (() => {
                    const def = getCommandDefinition(activeCommand.id);
                    if (!def) return null;
                    return (
                      <div className="w-full max-w-lg rounded bg-[#141820]/95 border border-[#38bdf8]/40 px-3 py-2 text-[11px] text-[#cbd5e1] shadow-xl space-y-1">
                        <div className="flex items-center justify-between text-[#38bdf8] font-semibold">
                          <span>How to Use: {def.label} ({def.id})</span>
                          <span className="text-[10px] text-[#94a3b8] font-mono-cad">
                            {def.aliases.join(' / ')}
                          </span>
                        </div>
                        <ol className="list-decimal pl-4 space-y-0.5 text-[#e2e8f0]">
                          {def.steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                        {def.tip && <div className="text-[10px] text-[#fde68a]">Tip: {def.tip}</div>}
                      </div>
                    );
                  })()}
              </div>
            )}

            {/* Find Text Floating Bar (Ctrl+F / FIND) */}
            {findBarOpen && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute top-2.5 right-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#161a21]/95 border border-[#38bdf8]/60 shadow-xl text-xs"
              >
                <Search size={13} className="text-[#38bdf8] shrink-0" />
                <input
                  ref={findInputRef}
                  type="text"
                  value={findQuery}
                  onChange={(e) => setFindQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      jumpToFindMatch(e.shiftKey ? findMatchIndex - 1 : findMatchIndex + 1);
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      setFindBarOpen(false);
                      setSearchHighlightWorld(null);
                    }
                  }}
                  placeholder="Find text in drawing..."
                  className="w-40 sm:w-52 bg-[#0f1318] border border-[#343b48] rounded px-2 py-0.5 text-white text-[11px] focus:outline-none focus:border-[#38bdf8]"
                />
                <span className="font-mono-cad text-[10px] text-[#94a3b8] min-w-[42px] text-center">
                  {findMatches.length > 0 ? `${findMatchIndex + 1}/${findMatches.length}` : '0/0'}
                </span>
                <button
                  type="button"
                  disabled={findMatches.length === 0}
                  onClick={() => jumpToFindMatch(findMatchIndex - 1)}
                  title="Previous Match"
                  className="p-1 rounded bg-[#242a35] text-[#e2e8f0] hover:bg-[#313847] disabled:opacity-35"
                >
                  <ChevronUp size={13} />
                </button>
                <button
                  type="button"
                  disabled={findMatches.length === 0}
                  onClick={() => jumpToFindMatch(findMatchIndex + 1)}
                  title="Next Match"
                  className="p-1 rounded bg-[#242a35] text-[#e2e8f0] hover:bg-[#313847] disabled:opacity-35"
                >
                  <ChevronDown size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFindBarOpen(false);
                    setSearchHighlightWorld(null);
                  }}
                  title="Close Find (Esc)"
                  className="p-1 rounded text-[#94a3b8] hover:text-white"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {/* DWG FastView Quick Floating Bar (Desktop & Tablet when workspaceMode === 'fastview') */}
            {workspaceMode === 'fastview' && resolvedPlatform !== 'phone' && !activeCommand && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#161a21]/92 border border-[#3a4354] shadow-2xl text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => zoomExtents()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  <Maximize2 size={12} />
                  <span>Fit</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('DIST')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  <Ruler size={12} />
                  <span>Dist</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('AREA')}
                  className="px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  Area
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('ID')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  <LocateFixed size={12} />
                  <span>ID</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('FIND')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  <Search size={12} />
                  <span>Find</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRightTab('layers');
                    setShowRightPanels((v) => !v);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  <Layers size={12} />
                  <span>Layers</span>
                </button>
                <button
                  type="button"
                  onClick={cycleBackgroundColor}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#242a35] hover:bg-[#313847] text-[#e2e8f0]"
                >
                  <Palette size={12} />
                  <span>BG</span>
                </button>
                <div className="w-px h-4 bg-[#343c4a] mx-0.5" />
                <button
                  type="button"
                  onClick={() => createNewDwgTab()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#38bdf8]/20 hover:bg-[#38bdf8]/30 border border-[#38bdf8]/40 text-[#38bdf8] font-semibold"
                >
                  <Plus size={12} />
                  <span>New Drawing</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('edit')}
                  className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#22c55e] hover:bg-[#4ade80] text-[#0f172a] font-semibold"
                >
                  <Edit3 size={12} />
                  <span>Edit CAD</span>
                </button>
              </div>
            )}

            {/* Right-Click / Long-Press Context Menu */}
            {contextMenu && (
              <div
                style={{ left: Math.min(contextMenu.x, window.innerWidth - 190), top: Math.min(contextMenu.y, window.innerHeight - 280) }}
                className="fixed z-50 w-48 bg-[#1f242e] border border-[#3c4556] rounded shadow-2xl py-1 text-xs"
              >
                <CtxItem
                  label={`Repeat ${lastCommandId}`}
                  onClick={() => {
                    setContextMenu(null);
                    startCommand(lastCommandId);
                  }}
                />
                {activeCommand && (
                  <CtxItem
                    label={isSelectionPhase(activeCommand) ? 'Confirm Selection' : 'Finish / Enter'}
                    onClick={() => {
                      setContextMenu(null);
                      finishMultiPointCommand(false);
                    }}
                  />
                )}
                <CtxItem
                  label={multiSelectMode ? 'Multi-Select: ON (Disable)' : 'Multi-Select: OFF (Enable)'}
                  onClick={() => {
                    setContextMenu(null);
                    setMultiSelectMode((v) => !v);
                  }}
                />
                {selectedIds.size === 1 &&
                  (() => {
                    const onlyEnt = doc.entities.find((item) => selectedIds.has(item.id));
                    if (
                      onlyEnt &&
                      (onlyEnt.type === 'text' ||
                        onlyEnt.type === 'mtext' ||
                        onlyEnt.type === 'leader' ||
                        onlyEnt.type === 'dimension')
                    ) {
                      return (
                        <CtxItem
                          label={onlyEnt.type === 'dimension' ? 'Edit Dimension Value' : 'Edit Text Contents'}
                          onClick={() => {
                            setContextMenu(null);
                            openEditTextForEntity(onlyEnt);
                          }}
                        />
                      );
                    }
                    return null;
                  })()}
                {selectedIds.size > 0 && (
                  <>
                    <div className="my-1 border-t border-[#2f3644]" />
                    <CtxItem label="Select Similar" onClick={() => startCommand('SELECTSIMILAR')} />
                    {selectedIds.size >= 2 && (
                      <CtxItem
                        label="Join Selected Lines"
                        onClick={() => {
                          setContextMenu(null);
                          runJoinForIds(Array.from(selectedIds));
                        }}
                      />
                    )}
                    <CtxItem label="Move" onClick={() => startCommand('MOVE')} />
                    <CtxItem label="Copy" onClick={() => startCommand('COPY')} />
                    <CtxItem label="Rotate" onClick={() => startCommand('ROTATE')} />
                    <CtxItem label="Erase" danger onClick={() => startCommand('ERASE')} />
                  </>
                )}
                <div className="my-1 border-t border-[#2f3644]" />
                <CtxItem
                  label="Zoom Extents"
                  onClick={() => {
                    setContextMenu(null);
                    zoomExtents();
                  }}
                />
                <CtxItem
                  label="Properties"
                  onClick={() => {
                    setContextMenu(null);
                    setRightTab('properties');
                    setShowRightPanels(true);
                  }}
                />
              </div>
            )}
          </div>

          {/* Model / Layout1 / Layout2 Tabs */}
          <div className="flex items-center justify-between px-2 h-6 bg-[#171a21] border-t border-[#2e3440] text-[11px] shrink-0">
            <div className="flex items-center gap-0.5">
              {doc.layouts.map((lay) => {
                const active = lay.id === doc.activeLayoutId;
                return (
                  <button
                    key={lay.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      updateDocument((prev) => ({ ...prev, activeLayoutId: lay.id }), false);
                    }}
                    className={`px-3 h-5 rounded-t text-[11px] font-medium transition-colors ${
                      active
                        ? 'bg-[#2a313e] text-[#38bdf8] border-t-2 border-t-[#38bdf8]'
                        : 'text-[#94a3b8] hover:text-white hover:bg-[#222731]'
                    }`}
                  >
                    {lay.name}
                  </button>
                );
              })}
            </div>
            <div className="text-[10px] text-[#64748b] hidden sm:block">
              {isModelSpace
                ? `Model Space · ${doc.entities.length} objects · Units: ${doc.settings.units}`
                : `Paper Space · ${activeLayout?.paperSize} ${activeLayout?.orientation}`}
            </div>
          </div>
        </div>

        {/* RIGHT-SIDE CUSTOMIZABLE VERTICAL TOOLBARS (Desktop & Tablet in CAD Edit Mode) */}
        {resolvedPlatform !== 'phone' && workspaceMode !== 'fastview' && (
          <div className="flex shrink-0">
            {(['draw', 'modify', 'dimension'] as ToolbarId[])
              .filter((id) => toolbarConfig[id].visible && toolbarConfig[id].dock === 'right')
              .map((id) => (
                <VerticalToolbarColumn
                  key={id}
                  toolbarId={id}
                  title={toolbarConfig[id].title}
                  tools={id === 'draw' ? DRAW_TOOLS : id === 'modify' ? MODIFY_TOOLS : DIMENSION_TOOLS}
                  config={toolbarConfig[id]}
                  activeCommand={activeCommand?.id || null}
                  onSelectCommand={startCommand}
                  side="right"
                  compactTouch={resolvedPlatform === 'tablet'}
                  onOpenCustomize={openCustomizeToolbar}
                  onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                />
              ))}
          </div>
        )}

        {/* RIGHT-SIDE DOCKING PANELS (Layers, Properties, Blocks, Design, Explorer) */}
        {resolvedPlatform !== 'phone' && showRightPanels && (
          <div className={`${resolvedPlatform === 'tablet' ? 'w-64' : 'w-72'} shrink-0 h-full overflow-hidden`}>
            <RightPanels
              doc={doc}
              activeTab={rightTab}
              onChangeTab={setRightTab}
              selectedIds={selectedIds}
              onSelectIds={setSelectedIds}
              onUpdateDocument={updateDocument}
              onInsertBlock={(blkName, scale, rotation) => {
                setActiveCommand({
                  id: 'INSERT',
                  step: 0,
                  points: [],
                  refs: [],
                  selectedIdsAtStart: [],
                  numericParam: scale,
                  numericParam2: rotation,
                  textParam: blkName,
                  targetEntityIds: [],
                });
                appendLog(`INSERT: Click insertion point for "${blkName}".`, 'command');
              }}
              onCreateBlockFromSelection={() => startCommand('BLOCK')}
              multiSelectMode={multiSelectMode}
              onToggleMultiSelect={() => setMultiSelectMode((v) => !v)}
              onSelectSimilar={() => startCommand('SELECTSIMILAR')}
              onJoinSelection={() => runJoinForIds(Array.from(selectedIds))}
              onZoomToEntity={zoomToEntity}
              onOpenUnits={() => setActiveModal('units')}
              onOpenDimStyle={() => startCommand('DIMSTYLE')}
            />
          </div>
        )}
      </div>

      {/* BOTTOM COMMAND LINE & STATUS BAR */}
      <CommandAndStatus
        logs={logs}
        activePrompt={activePromptInfo.prompt}
        activeCommand={activeCommand?.id || null}
        promptOptions={activePromptInfo.options}
        onSubmitInput={handleCommandLineSubmit}
        onCancelCommand={() => {
          setActiveCommand(null);
          appendLog('Command cancelled (*Cancel*).', 'info');
        }}
        onRepeatLastCommand={() => startCommand(lastCommandId)}
        cursorWorld={snapResult ? snapResult.point : cursorWorld}
        settings={doc.settings}
        onToggleSetting={(key) =>
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, [key]: !prev.settings[key] },
            }),
            false
          )
        }
        isModelSpace={isModelSpace}
        onToggleModelPaper={() => {
          const nextId = isModelSpace ? 'layout1' : 'model';
          updateDocument((prev) => ({ ...prev, activeLayoutId: nextId }), false);
        }}
        zoom={camera.zoom}
        onOpenSettings={() => setActiveModal('settings')}
        onOpenUnits={() => setActiveModal('units')}
        compact={resolvedPlatform === 'phone'}
        directTypeEnabled={!activeModal && !textModalPrompt && !arrayModalOpen && !findBarOpen}
        multiSelectMode={multiSelectMode}
        selectedCount={selectedIds.size}
        onToggleMultiSelect={() => setMultiSelectMode((v) => !v)}
        touchCrosshairMode={touchCrosshairMode}
        onToggleTouchCrosshair={() => setTouchCrosshairMode((v) => !v)}
        onOpenGuide={() => setActiveModal('tool_guide')}
      />

      {/* ANDROID PHONE TOUCH BOTTOM DOCK & DRAWERS */}
      {resolvedPlatform === 'phone' && (
        <MobileBottomDock
          doc={doc}
          activeCommand={activeCommand?.id || null}
          activeSheet={mobileSheet}
          onChangeSheet={setMobileSheet}
          onSelectCommand={startCommand}
          selectedIds={selectedIds}
          onSelectIds={setSelectedIds}
          onUpdateDocument={updateDocument}
          onInsertBlock={(blkName, scale, rotation) => {
            setActiveCommand({
              id: 'INSERT',
              step: 0,
              points: [],
              refs: [],
              selectedIdsAtStart: [],
              numericParam: scale,
              numericParam2: rotation,
              textParam: blkName,
              targetEntityIds: [],
            });
            setMobileSheet(null);
          }}
          onCreateBlockFromSelection={() => startCommand('BLOCK')}
          multiSelectMode={multiSelectMode}
          onToggleMultiSelect={() => setMultiSelectMode((v) => !v)}
          onSelectSimilar={() => startCommand('SELECTSIMILAR')}
          onJoinSelection={() => runJoinForIds(Array.from(selectedIds))}
          onOpenGuide={() => setActiveModal('tool_guide')}
          onZoomToEntity={zoomToEntity}
          onZoomExtents={() => zoomExtents()}
          touchCrosshairMode={touchCrosshairMode}
          onToggleTouchCrosshair={() => setTouchCrosshairMode((v) => !v)}
          touchBoxSelectMode={touchBoxSelectMode}
          onToggleTouchBoxSelect={() => setTouchBoxSelectMode((v) => !v)}
          activePrompt={activePromptInfo.prompt}
          canConfirmSelection={isSelectionPhase(activeCommand)}
          canFinishCommand={Boolean(
            activeCommand &&
              ((activeCommand.id === 'LINE' && activeCommand.points.length >= 2) ||
                (activeCommand.id === 'AREA' && activeCommand.points.length >= 3) ||
                (activeCommand.id === 'ALIGN' && activeCommand.step >= 1 && activeCommand.points.length === 2) ||
                (['PLINE', 'MLINE', 'SPLINE', 'LEADER', 'MLEADER', 'BOUNDARY', 'COPY'].includes(activeCommand.id) &&
                  activeCommand.points.length >= 1))
          )}
          canCloseChain={Boolean(
            activeCommand &&
              ['LINE', 'PLINE', 'MLINE', 'SPLINE'].includes(activeCommand.id) &&
              activeCommand.points.length >= 3
          )}
          canUndoVertex={Boolean(activeCommand && activeCommand.points.length > 0)}
          onConfirmSelection={() => confirmSelectionStep()}
          onFinishCommand={() => finishMultiPointCommand(false)}
          onCloseChain={() => finishMultiPointCommand(true)}
          onUndoVertex={() =>
            setActiveCommand((prev) =>
              prev && prev.points.length > 0 ? { ...prev, points: prev.points.slice(0, -1) } : prev
            )
          }
          onCancelCommand={() => {
            setActiveCommand(null);
            appendLog('Command cancelled (*Cancel*).', 'info');
          }}
          workspaceMode={workspaceMode}
          onToggleWorkspaceMode={toggleWorkspaceMode}
          onNewDwg={() => createNewDwgTab()}
          onOpenFind={() => startCommand('FIND')}
          onCycleBgColor={cycleBackgroundColor}
          onRunIdCommand={() => startCommand('ID')}
        />
      )}

      {/* MODALS */}
      {activeModal === 'dimstyle' && (
        <DimStyleModal doc={doc} onUpdate={updateDocument} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'units' && (
        <DrawingUnitsModal doc={doc} onApply={handleApplyUnitSystem} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'print' && (
        <PrintPlotModal doc={doc} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'settings' && (
        <WorkspaceSettingsModal doc={doc} onUpdate={updateDocument} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'templates' && (
        <TemplatesModal
          key={recentRefresh}
          recentFiles={listRecentFiles()}
          onLoadTemplate={loadTemplate}
          onLoadRecent={(fn) => {
            const loaded = loadRecentFile(fn);
            if (loaded) {
              applyImportedDocument(loaded);
            }
          }}
          onDeleteRecent={(fn) => {
            deleteRecentFile(fn);
            setRecentRefresh((n) => n + 1);
            showSaveToast(`Removed "${fn}" from local storage.`, 'success');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'dwg_notice' && (
        <DwgCompatibilityModal
          onExportDxf={handleExportDxf}
          onExportSvg={handleExportSvg}
          onExportPng={handleExportPng}
          onExportNative={() =>
            saveDocumentAs('cadmaster', doc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing')
          }
          onImportFile={() => fileInputRef.current?.click()}
          onConvertDwgToDxf={() => dwgConvertInputRef.current?.click()}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'save_as' && (
        <SaveAsModal
          filename={doc.metadata.filename}
          onSaveFormat={(format, baseName, options) => saveDocumentAs(format, baseName, options)}
          onConvertDwgToDxf={() => dwgConvertInputRef.current?.click()}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'toolbar_customize' && (
        <ToolbarCustomizeModal
          config={toolbarConfig}
          initialTab={toolbarCustomizeTab}
          onChange={setToolbarConfig}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'tool_guide' && (
        <ToolGuideModal onRunCommand={startCommand} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'about' && <AboutModal onClose={() => setActiveModal(null)} />}

      {/* Text / Block / Dimension Edit Input Modal */}
      {textModalPrompt && (
        <InlinePromptModal
          title={textModalPrompt.title}
          defaultValue={textModalPrompt.defaultVal}
          hint={textModalPrompt.hint}
          onConfirm={(v) => {
            textModalPrompt.onConfirm(v);
            setTextModalPrompt(null);
          }}
          onCancel={() => setTextModalPrompt(null)}
        />
      )}

      {/* Rectangular Array Modal */}
      {arrayModalOpen && (
        <ArrayPromptModal
          onConfirm={(rows, cols, rowSpace, colSpace) => {
            const sel = doc.entities.filter((e) => selectedIds.has(e.id));
            const clones: CadEntity[] = [];
            for (let r = 0; r < rows; r++) {
              for (let c = 0; c < cols; c++) {
                if (r === 0 && c === 0) continue;
                for (const ent of sel) {
                  clones.push({
                    ...translateEntity(ent, { x: c * colSpace, y: r * rowSpace }),
                    id: createId(ent.type),
                  });
                }
              }
            }
            updateDocument((prev) => ({ ...prev, entities: [...prev.entities, ...clones] }), true);
            setArrayModalOpen(false);
            appendLog(`ARRAY: Created ${rows}x${cols} rectangular array.`, 'info');
          }}
          onCancel={() => setArrayModalOpen(false)}
        />
      )}
    </div>
  );
}

const CtxItem: React.FC<{ label: string; onClick: () => void; danger?: boolean }> = ({
  label,
  onClick,
  danger,
}) => (
  <button
    onClick={onClick}
    className={`w-full px-3 py-1.5 text-left hover:bg-[#2c3442] ${
      danger ? 'text-[#f87171]' : 'text-[#e2e8f0]'
    }`}
  >
    {label}
  </button>
);

const InlinePromptModal: React.FC<{
  title: string;
  defaultValue: string;
  hint?: string;
  onConfirm: (val: string) => void;
  onCancel: () => void;
}> = ({ title, defaultValue, hint, onConfirm, onCancel }) => {
  const [val, setVal] = useState(defaultValue);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onCancel}>
      <div
        className="w-full max-w-sm bg-[#22262f] border border-[#3d4554] rounded-md p-4 space-y-3 text-xs shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-semibold text-white">{title}</div>
        {hint && <div className="text-[11px] text-[#94a3b8] leading-snug">{hint}</div>}
        <textarea
          autoFocus
          rows={3}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              onConfirm(val);
            }
          }}
          className="w-full bg-[#13161c] border border-[#343b48] rounded p-2 text-white focus:outline-none focus:border-[#38bdf8]"
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="px-3 py-1.5 rounded bg-[#2c3340] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(val)}
            className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};

const ArrayPromptModal: React.FC<{
  onConfirm: (rows: number, cols: number, rowSpace: number, colSpace: number) => void;
  onCancel: () => void;
}> = ({ onConfirm, onCancel }) => {
  const [rows, setRows] = useState(2);
  const [cols, setCols] = useState(3);
  const [rowSpace, setRowSpace] = useState(1200);
  const [colSpace, setColSpace] = useState(1500);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm bg-[#22262f] border border-[#3d4554] rounded-md p-4 space-y-3 text-xs">
        <div className="font-semibold text-white">Rectangular Array</div>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Rows</span>
            <input
              type="number"
              min={1}
              max={50}
              value={rows}
              onChange={(e) => setRows(Math.max(1, Number(e.target.value) || 1))}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Columns</span>
            <input
              type="number"
              min={1}
              max={50}
              value={cols}
              onChange={(e) => setCols(Math.max(1, Number(e.target.value) || 1))}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Row Offset</span>
            <input
              type="number"
              value={rowSpace}
              onChange={(e) => setRowSpace(Number(e.target.value) || 0)}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[#94a3b8]">Column Offset</span>
            <input
              type="number"
              value={colSpace}
              onChange={(e) => setColSpace(Number(e.target.value) || 0)}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-2 py-1 text-white"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="px-3 py-1.5 rounded bg-[#2c3340] text-[#cbd5e1]">
            Cancel
          </button>
          <button
            onClick={() => onConfirm(rows, cols, rowSpace, colSpace)}
            className="px-3 py-1.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold"
          >
            Create Array
          </button>
        </div>
      </div>
    </div>
  );
};
