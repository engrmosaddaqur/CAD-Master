import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  add,
  arcAnglesFrom3Points,
  boxMatchesBounds,
  breakEntityAtPoint,
  breakEntityBetweenPoints,
  circleFrom3Points,
  closestPointOnSegment,
  computeThroughOffsetDistance,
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
  extractClosedEntityPolygon,
  filletLines,
  findEnclosingBoundaryWithIslands,
  findSmallestEnclosingBoundary,
  flattenBlockPrimitives,
  chamferLines,
  formatDimensionText,
  getDimensionGeometry,
  getDocumentBBox,
  getEntityBBox,
  getEntityGrips,
  getPickableEdgeEndpoints,
  getPolygonVertices,
  getRectVertices,
  getSelectionGeometricSummary,
  hitTestEntities,
  joinEntitiesWithReport,
  lengthenEntityAdvanced,
  lengthenEntityByDelta,
  midpoint,
  mirrorEntity,
  offsetEntity,
  pointInPolygon,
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
  hitTestAllEntities,
  entityIntersectsFence,
  applySelectionMode,
  selectEntitiesInBox,
  selectEntitiesInPolygon,
  addBranchToLeader,
  removeBranchFromLeader,
} from './engine/math';
import {
  SELECTION_TYPE_FILTER_OPTIONS,
  applyPickToSelection,
  computeEffectivePickTolerancePx,
  expandSelectionIdsWithGroups,
  filterSelectableEntities,
  formatEntityHoverSummary,
  matchSimilarEntities,
  resolveClickSelectionCandidate,
  resolveEmptyReleaseAction,
  summarizeSelection,
  type EntityHoverSummary,
  type LastPickClickState,
  type PickAddMode,
  type PickDragMode,
  type SelectionPreviewMode,
  type SelectionTypeFilter,
} from './engine/selectionSystem';
import {
  applyMatchPropertiesToEntity,
  auditDocumentEntities,
  buildCenterLineEntity,
  buildCenterMarkEntities,
  buildRevisionCloudEntity,
  buildTableEntity,
  parseTableCsv,
  purgeUnusedDocumentItems,
  runOverkillCleanup,
} from './engine/drawingTools';
import { applyLayerToolOperation, type LayerToolOp } from './engine/formatTools';
import {
  applyDrawOrder,
  syncDataLinksInDocument,
  updateDocumentFields,
  type DrawOrderMode,
} from './engine/toolsFeatures';
import {
  applyDimSpaceToEntities,
  breakAtSinglePoint,
  build2DSolidEntity,
  buildArcAlignedTextEntities,
  buildBlendCurveBetweenEntities,
  buildBreaklinePolyline,
  buildDonutEntity,
  buildGdtToleranceEntity,
  buildJoggedRadiusDimension,
  buildPathArrayEntities,
  burstBlockReferenceEntities,
  changeSpaceEntities,
  divideEntityBySegments,
  explodeTextEntityToPolylines,
  flattenDocumentEntities,
  measureEntityBySpacing,
  reverseEntityVertices,
  setEntityByLayerProps,
} from './engine/advancedDrafting';
import {
  addDimensionalConstraintToDoc,
  addGeometricConstraintToDoc,
  applyParametersAndConstraintsToDoc,
  autoConstrainEntitiesInDoc,
} from './engine/parametricEngine';
import {
  dispatchCommandRequest,
  resolveDispatcherAlias,
} from './engine/commandDispatcher';
import {
  applyRailGaugePreset,
  createAlignmentFromPolylineEntity,
} from './engine/railDesignTools';
import type { GdtFrameRow } from './components/PublishModal';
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
  EyeOff,
  Lock,
  Unlock,
  Snowflake,
  Hand,
  ScanSearch,
  Play,
  Pause,
  Square,
  Repeat,
  RotateCw,
} from 'lucide-react';
import {
  ANIPATH_3D_TOUR,
  interpolateCamera2D,
  sampleAnipathNamedViews,
  shouldSkipCameraAnimation,
} from './engine/cameraAnimation';
import { resolveSnapPoint } from './engine/snapping';
import {
  findViewportAtPaperWorldPoint,
  getPaperSheetFitCamera,
  getPaperSheetSizeMm,
  getPaperViewportGrips,
  getViewportModelCamera,
  getViewportWorldBounds,
  hitTestPaperViewportBorder,
  renderCadViewport,
  resolvePaperBackgroundColor,
  updatePaperViewportGrip,
} from './engine/renderer';
import {
  formatViewportScaleLabel,
  generateMultiViewportsForLayout,
  getDocumentViewportScales,
  MULTI_VIEWPORT_PRESETS,
} from './engine/multiViewport';
import {
  computeBlockInsertUnitFactor,
  createBlankDwgDocument,
  createBlankImperialDocument,
  createBlankMetricDocument,
  createBuildingPlanDocument,
  createMechanicalFlangeDocument,
  createRailwayLayoutDocument,
  installUniversalPresetBlocks,
  unitNameToBlockSystem,
} from './engine/templates';
import {
  exportToDxf,
  importFromDxf,
  parseNativeDocument,
  serializeNativeDocument,
  type DxfAcadVersion,
  type DxfConversionReport,
} from './engine/dxf';
import {
  convertDwgToDxf,
  importDxfViaLibreDwgAsync,
  importFromDwgAsync,
  isBinaryDxf,
  type DwgImportProgress,
} from './engine/dwg';
import {
  exportToSvg,
  importFromPdf,
  importFromSvg,
  renderDocumentToPngBlob,
} from './engine/svgExchange';
import { generateVectorPdf, PAPER_DIMENSIONS_MM } from './engine/pdfPrint';
import {
  buildCreatedLayoutViewport,
  buildLegendTableEntity,
  buildNorthArrowEntities,
  buildScaleBarEntities,
  buildViewportClipPolygon,
} from './engine/layoutTools';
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
  canAttemptNativeSaveDialog,
  canUseNativeFilePicker,
  deleteTabFileHandle,
  inferEditableDiskFormat,
  isCrossOriginIframe,
  loadTabFileHandle,
  normalizeSaveFilename,
  openLocalFileWithPicker,
  overwriteLocalFileTarget,
  saveLocalFileWithNativeMultiDialog,
  saveLocalFileWithPicker,
  saveTabFileHandle,
  shareLocalFile,
  type EditableDiskFormat,
  type ExportDiskFormat,
  type FileSavePayload,
  type FileSaveTarget,
} from './engine/localFile';
import {
  convertDocumentUnits,
  formatAngleValue,
  formatDualArea,
  formatDualLength,
  formatLinearValue,
  getUnitDefinition,
  UNIT_DEFINITIONS,
} from './engine/units';
import {
  getCommandCursorSpec,
  getCommandDefinition,
  getCommandStepPrompt,
  parseCoordinateInput,
  resolveCommandInput,
} from './engine/commands';
import type { CadCommandId } from './engine/commands';
import {
  computeHatchOriginForBoundary,
  HATCH_CATEGORIES,
  HATCH_PATTERN_CATALOG,
} from './engine/hatchPatterns';
import {
  addSmartBranchToLeader,
  alignLeaderEntities,
  applyLeaderAnglePresetToEntity,
  applyOptionsToLeaderFields,
  buildLeaderPointsFromPicks,
  collectLeaderEntities,
  findClosestLeaderArm,
  findClosestLeaderBranch,
  getLeaderArmIndexForGrip,
  LEADER_ANGLE_PRESETS,
  leaderOptionsFromEntity,
  leaderOptionsFromStyle,
  resolveLeaderLandingSide,
  snapPointToAnglePreset,
  type LeaderCollectSeparator,
  type LeaderDraftOptions,
  type LeaderPlacementOrder,
} from './engine/leaderGeometry';
import type {
  AssociativeRef,
  BBox,
  BlockDefinition,
  CadEntity,
  DimensionEntity,
  DraftingSettings,
  DrawingDocument,
  ExternalReference,
  HatchEntity,
  HatchPatternName,
  LayoutTab,
  LeaderAttachmentMode,
  LeaderEntity,
  LeaderFrameStyle,
  LeaderLineType,
  LeaderTagShape,
  LineEntity,
  MLeaderStyle,
  PageSetup,
  PaperViewport,
  Point2D,
  Point3D,
  SnapResult,
  Solid3DEntity,
  Solid3DParams,
  ViewportCamera,
  WorkspaceModuleMode,
  Cad3DViewPreset,
  Cad3DVisualStyle,
  TextEntity,
} from './engine/types';
import {
  buildUnderlayFrameEntities,
  parseAcisSatToSolidsAndEntities,
  parseDxbToEntities,
  parseMeshFileToSolidAndEntities,
  parseWmfToEntities,
} from './engine/insertImporters';
import {
  cadEntityToExtrudedSolid,
  cadEntityToRevolvedSolid,
  cadEntityToSweptSolid,
  computeSolidGeometricMetrics,
  createPrimitiveSolid,
  exportSolidsToObj,
  exportSolidsToStl,
  generate3dBuildingFrom2dPlan,
  loftEntitiesToSolid,
  performBooleanCsgOnSolids,
} from './engine/solid3d';
import {
  buildSampleCivil3dWorldDocument,
  resolveCivil3DSettings,
} from './engine/civil3dWorld';
import {
  checkDwgServerExportStatus,
  exportDxfViaServerToDwg,
} from './engine/dwgServerExport';
import {
  exportDxfAsync,
  exportPdfAsync,
  exportSvgAsync,
} from './engine/exportClient';
import { parseDxfAsync } from './engine/dxfClient';
import { assessBigFileGuardrails } from './engine/bigDwgScene';
import { useSelectionFilters } from './hooks/useSelectionFilters';
const Viewport3D = lazy(() =>
  import('./components/Viewport3D').then((m) => ({ default: m.Viewport3D }))
);
import { ArrowStylePicker } from './components/ArrowStylePicker';
import { TopChrome, type WorkspacePlatformMode, type WorkspacePreset } from './components/TopChrome';
import type { CommandLaunchOptions, LayoutRibbonAction, RibbonTabId } from './components/CadRibbon';
import { UniversalWindow } from './components/UniversalWindow';
import {
  SpotObjectEditor,
  SpotTextEditor,
  type SpotTextCommitPayload,
  type SpotTextEntity,
} from './components/SpotEditors';
import {
  FloatingToolbarWindow,
  HorizontalToolbarStrip,
  VerticalToolbarColumn,
  type StartToolbarDragHandler,
} from './components/VerticalToolbars';
import {
  ALL_TOOLBAR_IDS,
  TOOLBAR_DISPLAY_LABELS,
  TOOLBAR_MASTER_TOOLS,
  loadPanelDockConfig,
  loadToolbarConfig,
  savePanelDockConfig,
  saveToolbarConfig,
  type PanelDockSide,
  type SingleToolbarConfig,
  type ToolbarDockSide,
  type ToolbarId,
  type WorkspacePanelDockConfig,
  type WorkspaceToolbarConfig,
} from './engine/toolbarConfig';
import {
  clonePanelDockConfig,
  cloneToolbarConfig,
  getActiveWorkspaceProfile,
  getBuiltInWorkspaceProfile,
  loadWorkspaceSystemState,
  resetBuiltInWorkspaceProfile,
  saveCurrentAsWorkspaceProfile,
  saveWorkspaceSystemState,
  switchWorkspaceInState,
  updateProfileSnapshotInState,
  type BuiltInWorkspaceId,
  type WorkspaceProfile,
  type WorkspaceSnapshot,
  type WorkspaceSystemState,
} from './engine/workspaceManager';
import type { RightPanelTab } from './components/RightPanels';
import { MultiViewportModal } from './components/MultiViewportModal';
import { CadSystemModals, type ActiveCadSystemModal } from './components/CadSystemModals';
import { LeaderEditorModal } from './components/LeaderEditorModal';
import { NavigationOverlay } from './components/NavigationOverlay';
import { CommandAndStatus, type CommandLogEntry } from './components/CommandAndStatus';
import {
  AboutModal,
  DimStyleModal,
  DrawingPropertiesModal,
  DrawingUnitsModal,
  DwgCompatibilityModal,
  PrintPlotModal,
  QSelectModal,
  SaveAsModal,
  SaveWorkspaceModal,
  SelectionFilterModal,
  TemplatesModal,
  ToolGuideModal,
  ToolbarCustomizeModal,
  WorkspaceSettingsDialog,
  WorkspaceSettingsModal,
  type ActiveModalType,
  type ApplyUnitSystemPayload,
  type SaveAsFormat,
  type SaveAsOptions,
} from './components/CadModals';
import { MobileBottomDock, type MobileSheetMode } from './components/MobileDrawer';
import { UiLayoutManagerPanel } from './components/UiLayoutManagerPanel';
import { ExpressModalRouter, type ExpressModalId } from './components/ExpressModals';
import { Civil3DRightEdgeStrip, Civil3DToolspace } from './components/Civil3DToolspace';
import type { Civil3DStudioTab } from './components/Civil3DStudioModal';
const Civil3DStudioModal = lazy(() =>
  import('./components/Civil3DStudioModal').then((m) => ({ default: m.Civil3DStudioModal }))
);
import type { RailToolModalId } from './components/RailToolsModal';
const PlanProfileSplitView = lazy(() =>
  import('./components/PlanProfileSplitView').then((m) => ({ default: m.PlanProfileSplitView }))
);
const RailToolsModal = lazy(() =>
  import('./components/RailToolsModal').then((m) => ({ default: m.RailToolsModal }))
);
import type { StudioWorkspaceId } from './components/studio/studioTypes';
import { StudioTitleBar } from './components/studio/StudioTitleBar';
import { StudioMenuBar } from './components/studio/StudioMenuBar';
import { StudioStatusBar } from './components/studio/StudioStatusBar';
import { StudioRibbon } from './components/studio/StudioRibbon';
import { StudioDrawingTabsBar, StudioModelLayoutBar } from './components/studio/StudioCanvasTabs';
import {
  StudioBottomDockLane,
  StudioFloatingLayer,
  StudioLeftDockLane,
  StudioRightDockLane,
  StudioTopDockLane,
  type ActiveAutoHideState,
  type ActivePanelStripDragState,
  type StudioDockHandlers,
} from './components/studio/StudioDockLanes';
import type { ActiveDockDragState } from './components/studio/StudioDockSurface';
import {
  CORE_UNIVERSAL_TOOLBAR_IDS,
  UNIVERSAL_TOOLBAR_IDS,
  isStudioToolbarId,
  type StudioDrawOrderKey,
  type StudioToolbarActions,
  type StudioToolbarPresetId,
  type StudioUcsActionKey,
  type StudioViewPresetKey,
  type StudioZoomActionKey,
} from './components/studio/StudioDockToolbars';
import {
  StudioToolbarContextMenu,
  StudioUniversalContextExtras,
  type ToolbarContextMenuState,
} from './components/studio/StudioContextMenu';
import type { StudioPanelContextProps } from './components/studio/StudioDockPanels';
import {
  STUDIO_DOCK_META_MAP,
  STUDIO_RAIL_LIMITS,
  addPanelToStrip,
  bringItemToFront,
  clampFloatingBounds,
  clampPanelStripScreenPos,
  cloneDockLayout,
  closeDockGroup,
  createDefaultDockLayout,
  deleteCustomDockLayout,
  detachTabFromGroup,
  detectDockZoneFromPointer,
  getMaxZIndex,
  getPanelStripLinkedSide,
  getPanelStripOrientation,
  getPanelStripState,
  groupPanelAsTab,
  loadCustomDockLayouts,
  STUDIO_DOCK_STORAGE_KEY,
  loadStudioDockLayout,
  moveDockGroup,
  moveDockItem,
  persistCustomDockLayouts,
  removePanelFromStrip,
  renameCustomDockLayout,
  reorderPanelStripItem,
  reorderTabInGroup,
  resetAllDockDimensions,
  resetPanelStripOrder,
  resizeDockPairWeights,
  saveStudioDockLayout,
  setActiveTabInGroup,
  setDockItemDimensions,
  setDockRailSize,
  setToolbarsVisibility,
  toggleDockAutoHide,
  toggleDockFloat,
  toggleDockItemVisibility,
  togglePanelStripFloat,
  togglePanelStripOrientation,
  updateDockItem,
  updateGroupBounds,
  updatePanelStripState,
  upsertCustomDockLayout,
  type CustomDockLayoutEntry,
  type StudioDockItemId,
  type StudioDockLayoutState,
  type StudioDockZone,
  type StudioLayoutPresetId,
  type StudioPanelStripDockZone,
} from './engine/studioDocking';
import {
  arrangeFloatingItemsOnScreen,
  clampDockLayoutToViewport,
} from './engine/windowState';
import { StudioPaletteModal } from './components/studio/StudioPaletteModal';
import { StudioDimensionsModal } from './components/studio/StudioDimensionsModal';
import { StudioLayoutsModal } from './components/studio/StudioLayoutsModal';
import { StudioShortcutsModal } from './components/studio/StudioShortcutsModal';
import { StudioUnsavedDialog } from './components/studio/StudioUnsavedDialog';
import { StudioRecoveryModal } from './components/studio/StudioRecoveryModal';
import { OpenSourceAcknowledgementsModal } from './components/studio/OpenSourceAcknowledgementsModal';
import { StudioCollabPanel } from './components/studio/StudioCollabPanel';
import { StudioCollabCanvasOverlay } from './components/studio/StudioCollabCanvasOverlay';
import type {
  CollaboratorPresence,
  DrawingLockInfo,
  ReviewComment,
} from './engine/collabService';
import {
  buildUnifiedHistoryTimeline,
  jumpSnapshotHistory,
} from './engine/historyTimeline';
import {
  RIGHT_STRIP_PANEL_ORDER,
  activateSingleRightPanel,
  activateSingleSidePanel,
  applyRightStripLayout,
  migrateStripPanelsToSide,
  setAllRightPanelsAutoHide,
  setAllSidePanelsAutoHide,
} from './components/studio/StudioRightPanelStrip';
import {
  StudioImportExportModal,
  type UnifiedExchangeFormat,
} from './components/studio/StudioImportExportModal';
import {
  SHORTCUTS_UPDATED_EVENT,
  loadCustomShortcuts,
  matchKeyboardEventToShortcut,
  type CustomShortcutEntry,
} from './engine/macroShortcuts';
import {
  loadRecoverySettings,
  saveRecoverySnapshot,
} from './engine/recoveryManager';
import {
  applyUiPreferencesToDocument,
  loadUiPreferences,
  saveUiPreferences,
  type UiPreferencesState,
} from './engine/uiPreferences';
import { StudioOpenFileDialog } from './components/studio/StudioOpenFileDialog';
import {
  StudioSaveFileDialog,
  type SaveDialogResultRequest,
} from './components/studio/StudioSaveFileDialog';
import { idbSaveDocument } from './engine/indexedDbStorage';
import { CadMasterViewer } from './viewer/ui/CadMasterViewer';
import {
  StudioPlatformHub,
  type PlatformHubTab,
} from './components/studio/StudioPlatformHub';
import { StudioWebGL2Overlay } from './components/studio/StudioWebGL2Overlay';
import { DeltaUndoStack } from './engine/deltaHistory';
import { listPendingSyncJobs } from './engine/syncQueue';
import {
  DEFAULT_MODEL_WORKSPACE_BG,
  STUDIO_PAPER_BACKDROP,
  applyThemeToDocument,
  isLightWorkspaceColor,
  loadModelWorkspaceBg,
  loadThemePreference,
  resolveModelWorkspaceBg,
  resolveUiTheme,
  saveModelWorkspaceBg,
  saveThemePreference,
  type ResolvedUiTheme,
  type UiThemePreference,
} from './engine/uiTheme';
import { applyWorkspaceBgToDoc, applyWorkspaceBgToTabs } from './engine/tabSyncHelpers';
import {
  CMD_MIME_TYPE,
  isCmdBinaryBuffer,
  isCmdFormatPayload,
  parseCmdAnyAsync,
  parseCmdDocument,
  serializeCmdDocument,
} from './engine/cmdFormat';
import {
  changeTextCaseInDocument,
  convertTextsToMText,
  exportDimStylesJson,
  exportDrawingPropsJson,
  fastSelectConnected,
  getSelectionBySeed,
  justifyTextEntities,
  maskTextEntities,
  mergePaperLayoutsIntoActive,
  orientTextEntities,
  resetDimTextOverrides,
  synchronizeLayoutViewports,
  unmaskTextEntities,
} from './engine/expressTools';
import {
  broadcastUiSync,
  getOrderedToolbarIds,
  loadUiArchitecture,
  reorderArray,
  reorderToolbarWithinDock,
  resolveDockTarget,
  saveUiArchitecture,
  subscribeUiSync,
  type CommandLineDockSide,
  type UiArchitectureState,
  type UiChromeVisibilityPatch,
} from './engine/uiLayoutSystem';
import { testConnection } from './engine/firebaseClient';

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
  multiple?: boolean;
  copyMode?: boolean;
  eraseSource?: boolean;
  throughMode?: boolean;
  breakTwoPoint?: boolean;
  lengthenMode?: 'delta' | 'total' | 'percent';
  dimSelectObj?: boolean;
  rectDimMode?: boolean;
  pendingLeaderText?: string;
  selectRemoveMode?: boolean;
  subSelectMode?: 'window' | 'crossing' | 'fence' | 'wpolygon' | 'cpolygon' | null;
  selectionUndoStack?: string[][];
}

interface DrawingTab {
  id: string;
  doc: DrawingDocument;
  undoStack: DrawingDocument[];
  redoStack: DrawingDocument[];
  isDirty: boolean;
  camera: ViewportCamera;
  selectedIds: string[];
  diskFilePath?: string;
  diskFileFormat?: EditableDiskFormat;
  hasSavedOnce?: boolean;
  lastSaveFormat?: SaveAsFormat;
}

const MAX_UNDO = 40;
const FASTVIEW_BG_CYCLE = ['#000000', '#1e2430', '#f8fafc'] as const;
const PICKBOX_SVG_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Crect x='5' y='5' width='14' height='14' fill='none' stroke='%2338bdf8' stroke-width='2'/%3E%3Crect x='11' y='11' width='2' height='2' fill='%23ffffff'/%3E%3C/svg%3E") 12 12, crosshair`;

function buildHatchEntityFromSettings(
  boundary: Point2D[],
  holes: Point2D[][] | undefined,
  baseProps: {
    layerId: string;
    color: string;
    linetype: 'BYLAYER' | 'Continuous' | 'Dashed' | 'Center' | 'Hidden' | 'Phantom' | 'DashDot';
    lineweight: number;
    transparency?: number;
  },
  settings: DraftingSettings,
  overrides?: {
    pattern?: HatchPatternName;
    scale?: number;
    angle?: number;
    doubleHatch?: boolean;
    hatchStyle?: 0 | 1 | 2;
  }
): HatchEntity {
  const pat: HatchPatternName = overrides?.pattern || settings.hatchPattern || 'ANSI31';
  const sc = Math.max(0.05, overrides?.scale ?? settings.hatchScale ?? 200);
  const ang = overrides?.angle ?? settings.hatchAngle ?? 0;
  const dbl = overrides?.doubleHatch ?? settings.hatchDouble ?? false;
  const hStyle = overrides?.hatchStyle ?? settings.hatchStyle ?? 0;
  const origin = computeHatchOriginForBoundary(boundary, settings.hatchOriginMode || 'current', { x: 0, y: 0 });
  const transparency = Math.max(0, Math.min(90, settings.hatchTransparency ?? baseProps.transparency ?? 0));

  return createDefaultHatch(boundary, { ...baseProps, transparency }, pat, sc, ang, {
    holes: holes && holes.length > 0 && hStyle !== 2 ? holes : undefined,
    hatchStyle: hStyle,
    doubleHatch: dbl,
    customSpacing: pat === 'USER' ? Math.max(1, settings.hatchCustomSpacing || 150) : undefined,
    origin,
    backgroundColor: settings.hatchBackgroundColor || undefined,
    associative: settings.hatchAssociative !== false,
    retainBoundary: settings.hatchRetainBoundary || false,
    gapTolerance: settings.hatchGapTolerance ?? 0.5,
    gradientType: pat === 'GRADIENT' ? settings.hatchGradientType || 'linear' : undefined,
    gradientColor1: pat === 'GRADIENT' ? settings.hatchGradientColor1 || '#2563eb' : undefined,
    gradientColor2: pat === 'GRADIENT' ? settings.hatchGradientColor2 || '#f8fafc' : undefined,
    gradientAngle: pat === 'GRADIENT' ? settings.hatchGradientAngle ?? 0 : undefined,
    gradientCentered: pat === 'GRADIENT' ? settings.hatchGradientCentered !== false : undefined,
    gradientOneColor: pat === 'GRADIENT' ? Boolean(settings.hatchGradientOneColor) : undefined,
    gradientTint: pat === 'GRADIENT' ? settings.hatchGradientTint ?? 78 : undefined,
  }) as HatchEntity;
}

const SELECTION_STEP_COMMANDS: ReadonlySet<CadCommandId> = new Set([
  'SELECT',
  'MOVE',
  'COPY',
  'ROTATE',
  'SCALE',
  'MIRROR',
  'ALIGN',
  'BLOCK',
  'JOIN',
  'ARRAY',
  'MLEADER_ALIGN',
  'MLEADER_COLLECT',
  'CUTBASE',
  'COPYBASE',
]);

function resolvePickAddMode(doc: DrawingDocument, fallbackMulti: boolean): PickAddMode {
  const pa = doc.settings.pickAdd;
  if (pa === 0 || pa === 1 || pa === 2) return pa;
  return fallbackMulti ? 2 : 0;
}

function isSelectionPreviewAllowed(doc: DrawingDocument, cmd: ActiveCommandSession | null): boolean {
  const mode: SelectionPreviewMode =
    doc.settings.selectionPreviewMode !== undefined
      ? doc.settings.selectionPreviewMode
      : doc.settings.selectionPreview === false
        ? 0
        : 3;
  if (mode === 0) return false;
  if (!cmd) return mode === 1 || mode === 3;
  return mode === 2 || mode === 3;
}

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
  'CENTERMARK',
  'CENTERLINE',
  'MATCHPROP',
  'DIVIDE',
  'MEASURE',
  'REGION',
  'PEDIT',
  'SPLINEDIT',
  'ARRAYPATH',
  'ARRAYPOLAR',
  'BLEND',
  'BREAKATPOINT',
  'REVERSE',
  'SETBYLAYER',
  'BURST',
  'ARCTEXT',
  'TXTEXP',
  'DIMJOGGED',
  'DIMBREAK',
  'DIMSPACE',
  'DIMEDIT_OBLIQUE',
  'DIMINSPECT',
  'GCCOINCIDENT',
  'GCPARALLEL',
  'GCPERPENDICULAR',
  'GCTANGENT',
  'GCCONCENTRIC',
  'GCSYMMETRIC',
  'GCEQUAL',
  'GCFIX',
  'GCHORIZONTAL',
  'GCVERTICAL',
  'DCLINEAR',
  'DCALIGNED',
  'DCRADIUS',
  'DCANGULAR',
  'DELCON',
]);

function isSelectionPhase(cmd: ActiveCommandSession | null): boolean {
  return Boolean(cmd && cmd.step === 0 && SELECTION_STEP_COMMANDS.has(cmd.id));
}

function isModelDraftingCommand(cmdId: CadCommandId): boolean {
  return ![
    'SELECT',
    'SELECTSIMILAR',
    'FENCE',
    'WPOLYGON',
    'CPOLYGON',
    'LASSO',
    'SCYCLE',
    'QSELECT',
    'SELECTPREV',
    'INVERTSELECT',
    'SELECTALL',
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
    'PUBLISH',
    'CLOUDSYNC',
    'PARAMETERS',
    'COGOIMPORT',
    'CIVILALIGNMENT',
    'CIVILPROFILE',
    'DXFOUT',
    'SVGOUT',
    'PNGOUT',
    'DWG',
    'DWGPROPS',
    'PURGE',
    'AUDIT',
    'ID',
    'FIND',
    'MSPACE',
    'PSPACE',
    '3DORBIT',
    'VPOINT3D',
    'STLOUT',
    'OBJOUT',
    'LIST',
    'MASSPROP',
    'TIME',
    'STATUS',
    'MEASURERADIUS',
    'MEASUREANGLE',
    'QUICKCALC',
    'SPELL',
    'SETVAR',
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
        <div className="flex flex-col items-center justify-center w-full h-full bg-[#081323] text-[#e2e8f0] p-6 text-center gap-3">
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

function computeEntitiesOrigin(ents: CadEntity[], blocks: Record<string, BlockDefinition>): Point2D {
  let minX = Infinity;
  let minY = Infinity;
  for (const e of ents) {
    const b = getEntityBBox(e, blocks);
    if (b) {
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
    }
  }
  return Number.isFinite(minX) && Number.isFinite(minY) ? { x: minX, y: minY } : { x: 0, y: 0 };
}

function computePreviewData(
  activeCommand: ActiveCommandSession | null,
  snapResult: SnapResult | null,
  cursorWorld: Point2D,
  doc: DrawingDocument,
  visibleEntities: CadEntity[],
  camZoom: number,
  baseProps: { layerId: string; color: string; linetype: 'BYLAYER'; lineweight: -1; transparency: 0 },
  isLayerLockedFn: (layerId: string) => boolean,
  spaceEntities: CadEntity[],
  shiftKey = false,
  leaderDraft?: LeaderDraftOptions,
  clipboardPreview?: { entities: CadEntity[]; basePoint: Point2D | null },
  selectionTypeFilter: SelectionTypeFilter = 'all'
): { previewEntities: CadEntity[]; previewHighlightIds: Set<string> } {
  const empty = { previewEntities: [] as CadEntity[], previewHighlightIds: new Set<string>() };
  if (!activeCommand) return empty;
  const targetPt = snapResult ? snapResult.point : cursorWorld;
  const c = activeCommand;
  const base = {
    ...baseProps,
    color: '#38bdf8',
    linetype: 'Dashed' as const,
    id: '__preview__',
  };
  const highlights = new Set<string>();
  const pickTol = 13 / Math.max(1e-5, camZoom);

  if (c.id === 'MVIEW' && c.points.length === 1) {
    return {
      previewEntities: [{ ...base, color: '#38bdf8', type: 'rect', p1: c.points[0], p2: targetPt }],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'LINE' && c.points.length >= 1) {
    return { previewEntities: [{ ...base, type: 'line', p1: c.points[c.points.length - 1], p2: targetPt }], previewHighlightIds: highlights };
  }
  if ((c.id === 'FENCE' || (isSelectionPhase(c) && c.subSelectMode === 'fence')) && c.points.length >= 1) {
    const fencePts = [...c.points, targetPt];
    if (fencePts.length >= 2 && isSelectionPreviewAllowed(doc, c)) {
      const selectableFenceEnts = filterSelectableEntities(visibleEntities, selectionTypeFilter);
      for (const ent of selectableFenceEnts) {
        if (entityIntersectsFence(ent, fencePts, doc.blocks)) {
          highlights.add(ent.id);
        }
      }
    }
    return {
      previewEntities: [
        {
          ...base,
          color: c.selectRemoveMode ? '#f97316' : '#f59e0b',
          linetype: 'Dashed',
          type: 'polyline',
          points: fencePts,
          closed: false,
        },
      ],
      previewHighlightIds: highlights,
    };
  }
  if (
    (c.id === 'WPOLYGON' ||
      c.id === 'CPOLYGON' ||
      (isSelectionPhase(c) && (c.subSelectMode === 'wpolygon' || c.subSelectMode === 'cpolygon'))) &&
    c.points.length >= 1
  ) {
    const polyPts = [...c.points, targetPt];
    const isCrossPoly = c.id === 'CPOLYGON' || c.subSelectMode === 'cpolygon';
    if (polyPts.length >= 3 && isSelectionPreviewAllowed(doc, c)) {
      const selectablePolyEnts = filterSelectableEntities(visibleEntities, selectionTypeFilter);
      const matched = selectEntitiesInPolygon(selectablePolyEnts, polyPts, isCrossPoly, doc.blocks);
      for (const ent of matched) {
        highlights.add(ent.id);
      }
    }
    return {
      previewEntities: [],
      previewHighlightIds: highlights,
    };
  }
  if ((c.id === 'PLINE' || c.id === 'SPLINE' || c.id === '3DPOLY' || c.id === 'SOLID') && c.points.length >= 1) {
    return {
      previewEntities: [{ ...base, type: 'polyline', points: [...c.points, targetPt], closed: c.id === 'SOLID' && c.points.length >= 2 }],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'BREAKLINE' && c.points.length === 1) {
    return {
      previewEntities: [buildBreaklinePolyline(c.points[0], targetPt, c.numericParam || 150, {
        layerId: base.layerId,
        color: '#38bdf8',
        linetype: 'Continuous',
        lineweight: 0.25,
        transparency: 0,
      })],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'DONUT') {
    const idR = Math.max(0, (c.numericParam || 200) / 2);
    const odR = Math.max(idR + 1, (c.numericParam2 || 500) / 2);
    const ghosts: CadEntity[] = [{ ...base, id: '__preview_donut_o', type: 'circle', center: targetPt, radius: odR }];
    if (idR > 0.1) ghosts.push({ ...base, id: '__preview_donut_i', type: 'circle', center: targetPt, radius: idR });
    return { previewEntities: ghosts, previewHighlightIds: highlights };
  }
  if ((c.id === 'LEADER' || c.id === 'MLEADER') && c.points.length >= 1) {
    const isMulti = c.id === 'MLEADER';
    const fallbackStyle = doc.mleaderStyles?.find((s) => s.id === doc.activeMLeaderStyleId) || doc.mleaderStyles?.[0];
    const fallbackH =
      doc.dimStyles.find((d) => d.id === doc.activeDimStyleId)?.textHeight ||
      doc.dimStyles[0]?.textHeight ||
      doc.textStyles[0]?.height ||
      180;
    const opts = leaderDraft || leaderOptionsFromStyle(fallbackStyle, fallbackH, isMulti, doc.activeTextStyleId || 'txt_standard');
    const angledTarget =
      c.points.length === 1 && opts.leaderAnglePreset !== null && opts.leaderAnglePreset !== undefined
        ? snapPointToAnglePreset(c.points[0], targetPt, opts.leaderAnglePreset)
        : targetPt;
    const previewPts = buildLeaderPointsFromPicks([...c.points, angledTarget], opts);
    const previewText =
      opts.contentType === 'none'
        ? ''
        : c.pendingLeaderText !== undefined
          ? c.pendingLeaderText
          : opts.contentType === 'block'
            ? 'A1'
            : opts.defaultText || (isMulti ? 'DETAIL CALLOUT' : 'LEADER NOTE');
    const ghost: LeaderEntity = {
      ...base,
      type: 'leader',
      points: previewPts,
      text: previewText,
      textHeight: opts.textHeight,
      isMulti,
      ...applyOptionsToLeaderFields(opts),
      leaderColor: opts.leaderColor === 'BYLAYER' ? '#38bdf8' : opts.leaderColor,
      textColor: opts.textColor === 'BYLAYER' ? '#bae6fd' : opts.textColor,
    };
    return { previewEntities: [ghost], previewHighlightIds: highlights };
  }
  if ((c.id === 'MARKUP_CALLOUT' || c.id === 'MARKUP_FREEHAND') && c.points.length >= 1) {
    return {
      previewEntities: [{ ...base, color: '#f43f5e', type: 'polyline', points: [...c.points, targetPt], closed: false }],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'MARKUP_HIGHLIGHT' && c.points.length === 1) {
    return {
      previewEntities: [{ ...base, color: '#facc15', type: 'rect', p1: c.points[0], p2: targetPt }],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'ADD_LEADER') {
    if (c.targetEntityIds[0]) {
      highlights.add(c.targetEntityIds[0]);
      const leader = spaceEntities.find((e): e is LeaderEntity => e.id === c.targetEntityIds[0] && e.type === 'leader');
      if (leader && leader.points.length >= 1) {
        const updated = addSmartBranchToLeader(leader, targetPt, doc);
        const newArm = updated.branches?.[updated.branches.length - 1];
        if (newArm && newArm.length >= 2) {
          const ghostArm: LeaderEntity = {
            ...leader,
            ...base,
            id: '__preview_branch__',
            color: '#4ade80',
            leaderColor: '#4ade80',
            points: newArm,
            branches: undefined,
            contentType: 'none',
            text: '',
            hasDogleg: false,
          };
          return { previewEntities: [ghostArm], previewHighlightIds: highlights };
        }
      }
    } else {
      const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (hit?.type === 'leader') highlights.add(hit.id);
    }
    return { previewEntities: [], previewHighlightIds: highlights };
  }
  if (c.id === 'REMOVE_LEADER') {
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (hit?.type === 'leader') {
      highlights.add(hit.id);
      const closest = findClosestLeaderBranch(hit, cursorWorld, doc);
      if (closest && hit.branches?.[closest.branchIndex]) {
        const ghostArm: LeaderEntity = {
          ...hit,
          ...base,
          id: '__preview_rem_branch__',
          color: '#fb7185',
          leaderColor: '#fb7185',
          points: hit.branches[closest.branchIndex],
          branches: undefined,
          contentType: 'none',
          text: '',
          hasDogleg: false,
        };
        return { previewEntities: [ghostArm], previewHighlightIds: highlights };
      }
    }
    return { previewEntities: [], previewHighlightIds: highlights };
  }
  if (c.id === 'MLEADER_ALIGN' && c.step >= 1) {
    const selSet = new Set(c.selectedIdsAtStart);
    const targets = spaceEntities.filter((e): e is LeaderEntity => e.type === 'leader' && selSet.has(e.id));
    targets.forEach((t) => highlights.add(t.id));
    if (targets.length >= 2) {
      const axis: 'vertical' | 'horizontal' = c.textParam === 'horizontal' ? 'horizontal' : 'vertical';
      const aligned = alignLeaderEntities(targets, targetPt, axis, c.numericParam || 0);
      const ghosts: CadEntity[] = aligned.map((l, i) => ({
        ...l,
        id: `__preview_ml_align_${i}`,
        color: '#38bdf8',
        leaderColor: '#38bdf8',
        textColor: '#bae6fd',
        linetype: 'Dashed',
      }));
      const span = 10000 / Math.max(1e-4, camZoom);
      ghosts.push({
        ...base,
        id: '__preview_ml_align_guide',
        color: '#38bdf8',
        type: 'line',
        p1: axis === 'vertical' ? { x: targetPt.x, y: targetPt.y - span } : { x: targetPt.x - span, y: targetPt.y },
        p2: axis === 'vertical' ? { x: targetPt.x, y: targetPt.y + span } : { x: targetPt.x + span, y: targetPt.y },
      });
      return { previewEntities: ghosts, previewHighlightIds: highlights };
    }
    return { previewEntities: [], previewHighlightIds: highlights };
  }
  if (c.id === 'MLEADER_COLLECT' && c.step >= 1) {
    const selSet = new Set(c.selectedIdsAtStart);
    const targets = spaceEntities.filter((e): e is LeaderEntity => e.type === 'leader' && selSet.has(e.id));
    targets.forEach((t) => highlights.add(t.id));
    if (targets.length >= 2) {
      const sep: LeaderCollectSeparator =
        c.textParam === 'comma' ? 'comma' : c.textParam === 'space' ? 'space' : 'newline';
      const collected = collectLeaderEntities(targets, targetPt, sep, doc);
      if (collected) {
        return {
          previewEntities: [
            {
              ...collected.merged,
              id: '__preview_ml_collect__',
              color: '#fbbf24',
              leaderColor: '#fbbf24',
              textColor: '#fef3c7',
              linetype: 'Dashed',
            },
          ],
          previewHighlightIds: highlights,
        };
      }
    }
    return { previewEntities: [], previewHighlightIds: highlights };
  }
  if (c.id === 'EATTEDIT' || c.id === 'HATCHEDIT' || c.id === 'TABLEEDIT') {
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (
      hit &&
      ((c.id === 'EATTEDIT' && hit.type === 'blockref') ||
        (c.id === 'HATCHEDIT' && hit.type === 'hatch') ||
        (c.id === 'TABLEEDIT' && hit.type === 'table'))
    ) {
      highlights.add(hit.id);
    }
    return { previewEntities: [], previewHighlightIds: highlights };
  }
  if (c.id === 'WIPEOUT' && c.points.length >= 1) {
    return {
      previewEntities: [
        { ...base, color: '#22c55e', type: 'polyline', points: [...c.points, targetPt], closed: c.points.length >= 2 },
      ],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'REVCLOUD' && c.points.length === 1) {
    return {
      previewEntities: [
        {
          ...buildRevisionCloudEntity(c.points[0], targetPt, base.layerId, c.numericParam > 1 ? c.numericParam : undefined),
          id: '__preview_revcloud__',
          color: '#38bdf8',
        },
      ],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'TABLE') {
    const rows = Math.max(1, Math.round(c.numericParam || 4));
    const cols = Math.max(1, Math.round(c.numericParam2 || 3));
    return {
      previewEntities: [
        {
          ...buildTableEntity(targetPt, rows, cols, 360, 120, 48, base.layerId),
          id: '__preview_table__',
          color: '#38bdf8',
          linetype: 'Dashed',
        },
      ],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'CALIBRATE') {
    if (c.points.length === 1) {
      return {
        previewEntities: [{ ...base, color: '#facc15', type: 'line', p1: c.points[0], p2: targetPt }],
        previewHighlightIds: highlights,
      };
    }
    if (c.points.length >= 2) {
      return {
        previewEntities: [{ ...base, color: '#facc15', linetype: 'Continuous', type: 'line', p1: c.points[0], p2: c.points[1] }],
        previewHighlightIds: highlights,
      };
    }
  }
  if (c.id === 'CENTERMARK' || c.id === 'CENTERLINE' || c.id === 'MATCHPROP') {
    if (c.targetEntityIds[0]) highlights.add(c.targetEntityIds[0]);
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (hit) {
      if (c.id === 'CENTERMARK' && (hit.type === 'circle' || hit.type === 'arc')) highlights.add(hit.id);
      if (c.id === 'CENTERLINE' && hit.type === 'line' && hit.id !== c.targetEntityIds[0]) highlights.add(hit.id);
      if (c.id === 'MATCHPROP') highlights.add(hit.id);
    }
    return { previewEntities: [], previewHighlightIds: highlights };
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
  if (c.id === 'HATCH' || c.id === 'BHATCH' || c.id === 'GRADIENT') {
    const gapTol = doc.settings.hatchGapTolerance ?? 0.5;
    const matched = findEnclosingBoundaryWithIslands(cursorWorld, visibleEntities, gapTol);
    let boundary: Point2D[] = matched ? matched.boundary : [];
    const holes: Point2D[][] = matched ? matched.holes : [];
    if (matched?.sourceEntity) highlights.add(matched.sourceEntity.id);
    if (boundary.length < 3) {
      const hit = hitTestEntities(cursorWorld, visibleEntities, Math.max(pickTol, 14 / Math.max(1e-5, camZoom)), doc.blocks);
      if (hit && !isLayerLockedFn(hit.layerId)) {
        const extracted = extractClosedEntityPolygon(hit);
        if (extracted && extracted.length >= 3) {
          boundary = extracted;
          highlights.add(hit.id);
        }
      }
    }
    if (boundary.length >= 3) {
      const pat: HatchPatternName =
        c.id === 'GRADIENT' ? 'GRADIENT' : (c.textParam as HatchPatternName) || doc.settings.hatchPattern || 'ANSI31';
      const hatchScale = Math.max(0.05, c.numericParam || doc.settings.hatchScale || 200);
      const hatchAngle = c.numericParam2 ?? doc.settings.hatchAngle ?? 0;
      const prevHatch = buildHatchEntityFromSettings(
        boundary,
        holes,
        { ...baseProps, color: pat === 'GRADIENT' ? baseProps.color : '#38bdf8' },
        doc.settings,
        {
          pattern: pat,
          scale: hatchScale,
          angle: hatchAngle,
          doubleHatch: c.multiple ?? doc.settings.hatchDouble ?? false,
        }
      );
      const previewEntities: CadEntity[] = [
        { ...prevHatch, id: '__preview_hatch__' },
        { ...base, id: '__preview_hatch_bnd__', color: '#38bdf8', type: 'polyline', points: boundary, closed: true },
        ...holes.map((hPts, idx) => ({
          ...base,
          id: `__preview_hatch_hole_${idx}`,
          color: '#f59e0b',
          linetype: 'Dashed' as const,
          type: 'polyline' as const,
          points: hPts,
          closed: true,
        })),
      ];
      return {
        previewEntities,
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
  if (c.id === 'CIRCLE') {
    if (c.textParam === '2P' && c.points.length === 1) {
      const center = midpoint(c.points[0], targetPt);
      const r = Math.max(0.5, dist(c.points[0], targetPt) / 2);
      return {
        previewEntities: [
          { ...base, id: '__prev_c_dia__', color: '#facc15', type: 'line', p1: c.points[0], p2: targetPt },
          { ...base, type: 'circle', center, radius: r },
        ],
        previewHighlightIds: highlights,
      };
    }
    if (c.textParam === '3P') {
      if (c.points.length === 1) {
        return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
      }
      if (c.points.length === 2) {
        const spec = circleFrom3Points(c.points[0], c.points[1], targetPt);
        if (spec) {
          return { previewEntities: [{ ...base, type: 'circle', center: spec.center, radius: spec.radius }], previewHighlightIds: highlights };
        }
        return { previewEntities: [{ ...base, type: 'line', p1: c.points[0], p2: targetPt }], previewHighlightIds: highlights };
      }
    }
    if (c.points.length === 1) {
      const r = Math.max(0.5, c.textParam === 'D' ? dist(c.points[0], targetPt) / 2 : dist(c.points[0], targetPt));
      return { previewEntities: [{ ...base, type: 'circle', center: c.points[0], radius: r }], previewHighlightIds: highlights };
    }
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
          inscribed: c.textParam !== 'C',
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
    const src = spaceEntities.find((e) => e.id === c.targetEntityIds[0]);
    if (src) {
      const effDist = c.throughMode
        ? (computeThroughOffsetDistance(src, targetPt) ?? 0)
        : (c.numericParam || 200);
      const previewOff = effDist > 0 ? offsetEntity(src, effDist, targetPt) : null;
      if (previewOff) {
        return {
          previewEntities: [{ ...previewOff, id: '__preview_offset__', color: '#38bdf8', linetype: 'Dashed' }],
          previewHighlightIds: highlights,
        };
      }
    }
    return { previewEntities: [], previewHighlightIds: highlights };
  }
  const effectiveTrimOrExtend =
    c.id === 'TRIM' ? (shiftKey ? 'EXTEND' : 'TRIM') : c.id === 'EXTEND' ? (shiftKey ? 'TRIM' : 'EXTEND') : null;
  if (effectiveTrimOrExtend === 'TRIM') {
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (hit && !isLayerLockedFn(hit.layerId)) {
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
  if (effectiveTrimOrExtend === 'EXTEND') {
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (hit && !isLayerLockedFn(hit.layerId)) {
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
      } else if (hit.type === 'polyline' || hit.type === 'mline') {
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
          const extended = extendLineToBoundary(bestSeg, cursorWorld, others, doc.blocks);
          if (extended) {
            highlights.add(hit.id);
            return {
              previewEntities: [{ ...extended, id: '__prev_ext__', color: '#22c55e', linetype: 'Dashed' }],
              previewHighlightIds: highlights,
            };
          }
        }
      }
    }
    return empty;
  }
  if (c.id === 'LENGTHEN' && (c.lengthenMode || 'delta')) {
    const lMode = c.lengthenMode || 'delta';
    if (lMode !== 'delta' || Math.abs(c.numericParam) >= 1e-4) {
      const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (hit && !isLayerLockedFn(hit.layerId)) {
        const lengthened = lengthenEntityAdvanced(hit, cursorWorld, lMode, c.numericParam);
        if (lengthened) {
          highlights.add(hit.id);
          const isPositive =
            lMode === 'delta' ? c.numericParam >= 0 : lMode === 'percent' ? c.numericParam >= 100 : true;
          return {
            previewEntities: [
              {
                ...lengthened,
                id: '__prev_len__',
                color: isPositive ? '#22c55e' : '#ef4444',
                linetype: 'Dashed',
              },
            ],
            previewHighlightIds: highlights,
          };
        }
      }
    }
    return empty;
  }
  if (c.id === 'BREAK') {
    const arm = 10 / Math.max(1e-5, camZoom);
    if (c.breakTwoPoint && c.targetEntityIds[0] && c.pickPoints?.[0]) {
      const src = spaceEntities.find((e) => e.id === c.targetEntityIds[0]);
      if (src) {
        highlights.add(src.id);
        const bp1 = c.pickPoints[0];
        const bp2 = snapResult && dist(cursorWorld, snapResult.point) <= pickTol * 1.6 ? snapResult.point : cursorWorld;
        const broken = breakEntityBetweenPoints(src, bp1, bp2, doc.blocks) || [];
        return {
          previewEntities: [
            ...broken.map((seg, idx) => ({ ...seg, id: `__brk_seg_${idx}`, color: '#22c55e', linetype: 'Dashed' as const })),
            { ...base, id: '__brk_a1__', color: '#facc15', linetype: 'Continuous', type: 'line', p1: { x: bp1.x - arm, y: bp1.y - arm }, p2: { x: bp1.x + arm, y: bp1.y + arm } },
            { ...base, id: '__brk_b1__', color: '#facc15', linetype: 'Continuous', type: 'line', p1: { x: bp1.x - arm, y: bp1.y + arm }, p2: { x: bp1.x + arm, y: bp1.y - arm } },
            { ...base, id: '__brk_a2__', color: '#facc15', linetype: 'Continuous', type: 'line', p1: { x: bp2.x - arm, y: bp2.y - arm }, p2: { x: bp2.x + arm, y: bp2.y + arm } },
            { ...base, id: '__brk_b2__', color: '#facc15', linetype: 'Continuous', type: 'line', p1: { x: bp2.x - arm, y: bp2.y + arm }, p2: { x: bp2.x + arm, y: bp2.y - arm } },
          ],
          previewHighlightIds: highlights,
        };
      }
    }
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (hit && !isLayerLockedFn(hit.layerId)) {
      const bp =
        snapResult && dist(cursorWorld, snapResult.point) <= pickTol * 1.6
          ? snapResult.point
          : cursorWorld;
      const canBreak = Boolean(breakEntityAtPoint(hit, bp, doc.blocks)?.length);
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
      const ent1 = spaceEntities.find((e) => e.id === c.targetEntityIds[0]);
      const segIdx1 = c.compoundSegIndices?.[0] ?? -1;
      const pick1 = c.pickPoints?.[0];
      const hit2 = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
      if (ent1 && hit2 && !isLayerLockedFn(hit2.layerId)) {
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
  if ((c.id === 'PASTECLIP' || c.id === 'PASTEBLOCK') && clipboardPreview && clipboardPreview.entities.length > 0) {
    const origin = clipboardPreview.basePoint ?? computeEntitiesOrigin(clipboardPreview.entities, doc.blocks);
    const delta = sub(targetPt, origin);
    return {
      previewEntities: clipboardPreview.entities.map((e, idx) => ({
        ...translateEntity(e, delta),
        id: `__paste_prev_${idx}`,
        color: '#38bdf8',
      })),
      previewHighlightIds: highlights,
    };
  }
  if ((c.id === 'DIMLINEAR' || c.id === 'DIMALIGNED') && c.points.length === 0 && c.dimSelectObj) {
    const hit = hitTestEntities(cursorWorld, visibleEntities, pickTol, doc.blocks);
    if (hit) {
      const edge = getPickableEdgeEndpoints(hit, cursorWorld, doc.blocks);
      if (edge) {
        highlights.add(hit.id);
        return {
          previewEntities: [{ ...base, id: '__dim_obj_edge__', color: '#38bdf8', type: 'line', p1: edge.p1, p2: edge.p2 }],
          previewHighlightIds: highlights,
        };
      }
    }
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
      previewEntities: spaceEntities
        .filter((e) => selSet.has(e.id))
        .map((e) => ({ ...translateEntity(e, delta), id: `prev_${e.id}`, color: '#38bdf8' })),
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'ROTATE' && c.points.length === 1) {
    const ang = Math.atan2(targetPt.y - c.points[0].y, targetPt.x - c.points[0].x);
    const selSet = new Set(c.selectedIdsAtStart);
    return {
      previewEntities: spaceEntities
        .filter((e) => selSet.has(e.id))
        .map((e) => ({ ...rotateEntity(e, c.points[0], ang), id: `prev_${e.id}`, color: '#38bdf8' })),
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'SCALE' && c.points.length === 1) {
    return {
      previewEntities: [{ ...base, color: '#facc15', type: 'line', p1: c.points[0], p2: targetPt }],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'SCALE' && c.points.length === 2) {
    const basePt = c.points[0];
    const refLen = Math.max(1e-6, dist(basePt, c.points[1]));
    const factor = Math.max(0.01, dist(basePt, targetPt) / refLen);
    const selSet = new Set(c.selectedIdsAtStart);
    return {
      previewEntities: [
        { ...base, id: '__scale_ref__', color: '#facc15', type: 'line', p1: basePt, p2: targetPt },
        ...spaceEntities
          .filter((e) => selSet.has(e.id))
          .map((e) => ({ ...scaleEntity(e, basePt, factor), id: `prev_${e.id}`, color: '#38bdf8' })),
      ],
      previewHighlightIds: highlights,
    };
  }
  if (c.id === 'MIRROR' && c.points.length === 1) {
    const m1 = c.points[0];
    const selSet = new Set(c.selectedIdsAtStart);
    return {
      previewEntities: [
        { ...base, color: '#facc15', type: 'line', p1: m1, p2: targetPt },
        ...spaceEntities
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
          ...spaceEntities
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
        previewEntities: spaceEntities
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
}

function CadMasterApp() {
  const initialSampleDoc = useMemo(() => createBuildingPlanDocument(), []);
  const bootWorkspace = useMemo(() => loadWorkspaceState(), []);
  const bootWorkspaceSystem = useMemo(() => loadWorkspaceSystemState(), []);
  const bootWorkspaceProfile = useMemo(
    () => getActiveWorkspaceProfile(bootWorkspaceSystem),
    [bootWorkspaceSystem]
  );
  const initialTabs: DrawingTab[] = useMemo(() => {
    const bootModelBg = resolveModelWorkspaceBg(loadModelWorkspaceBg());
    const bootCrosshair = isLightWorkspaceColor(bootModelBg) ? '#0f172a' : '#ffffff';
    if (bootWorkspace && bootWorkspace.tabs.length > 0) {
      return bootWorkspace.tabs.map((t) => ({
        id: t.id,
        doc: {
          ...t.doc,
          settings: {
            ...t.doc.settings,
            backgroundColor: bootModelBg,
            crosshairColor: bootCrosshair,
          },
        },
        undoStack: [],
        redoStack: [],
        isDirty: Boolean(t.isDirty),
        camera: t.camera || { panX: 160, panY: 560, zoom: 0.055 },
        selectedIds: [],
        diskFilePath: t.diskFilePath,
        diskFileFormat: t.diskFileFormat,
        hasSavedOnce: t.hasSavedOnce,
        lastSaveFormat: t.lastSaveFormat as SaveAsFormat | undefined,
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
        hasSavedOnce: false,
        lastSaveFormat: 'dwg_2018',
      },
    ];
  }, [bootWorkspace, initialSampleDoc]);
  const initialActiveTab = useMemo(
    () => initialTabs.find((t) => t.id === bootWorkspace?.activeTabId) || initialTabs[0],
    [bootWorkspace, initialTabs]
  );

  const bootIsWorld3d =
    bootWorkspaceProfile.id === 'world3d' || bootWorkspaceProfile.basePreset === 'world3d';
  const [tabs, setTabs] = useState<DrawingTab[]>(() =>
    bootIsWorld3d
      ? initialTabs.map((t) =>
          t.id === initialActiveTab.id
            ? {
                ...t,
                doc: {
                  ...t.doc,
                  settings: {
                    ...t.doc.settings,
                    visualStyle: '2d_wireframe',
                    visualStyle3d: 'wireframe_3d',
                    projection3d: 'orthographic',
                    viewRotationDeg: 0,
                  },
                },
              }
            : t
        )
      : initialTabs
  );
  const [activeTabId, setActiveTabId] = useState<string>(initialActiveTab.id);
  const [doc, setDoc] = useState<DrawingDocument>(() =>
    bootIsWorld3d
      ? {
          ...initialActiveTab.doc,
          settings: {
            ...initialActiveTab.doc.settings,
            visualStyle: '2d_wireframe',
            visualStyle3d: 'wireframe_3d',
            projection3d: 'orthographic',
            viewRotationDeg: 0,
          },
        }
      : initialActiveTab.doc
  );
  const [undoStack, setUndoStack] = useState<DrawingDocument[]>([]);
  const [redoStack, setRedoStack] = useState<DrawingDocument[]>([]);
  const [isDirty, setIsDirty] = useState<boolean>(initialActiveTab.isDirty);

  const [camera, setCamera] = useState<ViewportCamera>(initialActiveTab.camera);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const {
    selectionTypeFilter,
    selectionTypeFilterRef,
    setSelectionTypeFilter,
    cycleSelectionFilter,
    computeSelectAllIds,
    computeInvertIds,
  } = useSelectionFilters();
  const [isolatedHiddenIds, setIsolatedHiddenIds] = useState<Set<string>>(() => new Set());
  const [activeViewportId, setActiveViewportId] = useState<string | null>(null);
  const [selectedViewportId, setSelectedViewportId] = useState<string | null>(null);
  const [isTwoClickBoxSelecting, setIsTwoClickBoxSelecting] = useState<boolean>(false);

  const [activeCommand, setActiveCommand] = useState<ActiveCommandSession | null>(null);
  const [lastCommandId, setLastCommandId] = useState<CadCommandId>('LINE');
  const [recentCommands, setRecentCommands] = useState<CadCommandId[]>(['LINE', 'PLINE', 'CIRCLE', 'MOVE', 'COPY', 'TRIM']);
  const [lastLinearDim, setLastLinearDim] = useState<DimensionEntity | null>(null);
  const [clipboard, setClipboard] = useState<CadEntity[]>([]);
  const [clipboardBasePoint, setClipboardBasePoint] = useState<Point2D | null>(null);
  const [copiedLink, setCopiedLink] = useState<string>('');
  const clipboardRef = useRef<CadEntity[]>([]);
  const clipboardBasePointRef = useRef<Point2D | null>(null);
  clipboardRef.current = clipboard;
  clipboardBasePointRef.current = clipboardBasePoint;

  const [isPointerOverCanvas, setIsPointerOverCanvas] = useState<boolean>(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [toolbarContextMenu, setToolbarContextMenu] = useState<ToolbarContextMenuState | null>(null);
  const [layoutContextMenu, setLayoutContextMenu] = useState<{ x: number; y: number; layoutId: string } | null>(null);
  const [editingLayoutId, setEditingLayoutId] = useState<string | null>(null);
  const [editingLayoutName, setEditingLayoutName] = useState<string>('');

  const [workspaceSystem, setWorkspaceSystem] = useState<WorkspaceSystemState>(bootWorkspaceSystem);
  const workspaceSystemRef = useRef<WorkspaceSystemState>(workspaceSystem);
  workspaceSystemRef.current = workspaceSystem;
  const activeWorkspaceProfile = useMemo(
    () => getActiveWorkspaceProfile(workspaceSystem),
    [workspaceSystem]
  );

  const [panelDockConfig, setPanelDockConfig] = useState<WorkspacePanelDockConfig>(() =>
    clonePanelDockConfig(bootWorkspaceProfile.panelDockConfig)
  );
  const rightTab = panelDockConfig.activeTab;
  const showRightPanels = panelDockConfig.visible;
  const setRightTab = useCallback((tab: RightPanelTab) => {
    setPanelDockConfig((prev) => ({ ...prev, activeTab: tab }));
  }, []);
  const setShowRightPanels = useCallback((updater: boolean | ((prev: boolean) => boolean)) => {
    setPanelDockConfig((prev) => ({
      ...prev,
      visible: typeof updater === 'function' ? updater(prev.visible) : updater,
    }));
  }, []);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const [uiArch, setUiArch] = useState<UiArchitectureState>(() => loadUiArchitecture());
  const [uiManagerOpen, setUiManagerOpen] = useState(false);
  const [expressModal, setExpressModal] = useState<ExpressModalId | null>(null);
  const [civilToolspaceOpen, setCivilToolspaceOpen] = useState(true);
  const [showCivilEdgeStrips, setShowCivilEdgeStrips] = useState(false);
  const [civilStudioTab, setCivilStudioTab] = useState<Civil3DStudioTab | null>(null);
  const [planProfileSplitOpen, setPlanProfileSplitOpen] = useState(false);
  const pendingWorkspaceSwitchCmdRef = useRef<string | null>(null);
  const [dragFileTabId, setDragFileTabId] = useState<string | null>(null);
  const [dragOverFileTabId, setDragOverFileTabId] = useState<string | null>(null);
  const [dragLayoutTabId, setDragLayoutTabId] = useState<string | null>(null);
  const [dragOverLayoutTabId, setDragOverLayoutTabId] = useState<string | null>(null);
  const suppressSyncBroadcastRef = useRef(false);
  const [activeDockDrag, setActiveDockDrag] = useState<{
    kind: 'toolbar' | 'panel' | 'command_line';
    toolbarId?: ToolbarId;
    label: string;
    targetDock: ToolbarDockSide | PanelDockSide | CommandLineDockSide;
    pointerX: number;
    pointerY: number;
    grabOffsetX: number;
    grabOffsetY: number;
  } | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<'edit' | 'fastview'>('edit');
  const [uiShell, setUiShell] = useState<'studio' | 'classic'>(() => {
    try {
      const saved = window.localStorage.getItem('cadmaster_ui_shell_v1');
      return saved === 'classic' ? 'classic' : 'studio';
    } catch {
      return 'studio';
    }
  });
  const [viewerOnlyMode, setViewerOnlyMode] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('viewer') === '1';
    } catch {
      return false;
    }
  });
  const [themePref, setThemePref] = useState<UiThemePreference>(() => loadThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedUiTheme>(() =>
    resolveUiTheme(loadThemePreference())
  );
  const [modelWorkspaceBg, setModelWorkspaceBg] = useState<string | null>(() =>
    loadModelWorkspaceBg()
  );
  const modelWorkspaceBgRef = useRef<string | null>(modelWorkspaceBg);
  modelWorkspaceBgRef.current = modelWorkspaceBg;
  const [studioPaletteOpen, setStudioPaletteOpen] = useState(false);
  const [studioCollabOpen, setStudioCollabOpen] = useState(false);
  const [collabPresence, setCollabPresence] = useState<CollaboratorPresence[]>([]);
  const [collabCurrentUid, setCollabCurrentUid] = useState<string | null>(null);
  const [collabComments, setCollabComments] = useState<ReviewComment[]>([]);
  const [collabLock, setCollabLock] = useState<DrawingLockInfo | null>(null);
  const [dwgServerAvailable, setDwgServerAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void checkDwgServerExportStatus().then((status) => {
      if (active) setDwgServerAvailable(status.available);
    });
    return () => {
      active = false;
    };
  }, []);
  const [studioDimensionsOpen, setStudioDimensionsOpen] = useState(false);
  const [openFileDialogOpen, setOpenFileDialogOpen] = useState(false);
  const [saveFileDialogMode, setSaveFileDialogMode] = useState<'save' | 'save_as' | null>(null);
  const [studioLayoutsOpen, setStudioLayoutsOpen] = useState(false);
  const [studioShortcutsOpen, setStudioShortcutsOpen] = useState(false);
  const [studioRecoveryOpen, setStudioRecoveryOpen] = useState(false);
  const [studioAcksOpen, setStudioAcksOpen] = useState(false);
  const [studioImportExportMode, setStudioImportExportMode] = useState<'import' | 'export' | null>(null);
  const [uiPrefs, setUiPrefs] = useState<UiPreferencesState>(() => loadUiPreferences());
  const customShortcutsRef = useRef<CustomShortcutEntry[]>(loadCustomShortcuts());
  const [pendingCloseTabId, setPendingCloseTabId] = useState<string | null>(null);
  const pendingCloseQueueRef = useRef<string[]>([]);
  const closeAfterSaveTabIdRef = useRef<string | null>(null);
  const [customDockLayouts, setCustomDockLayouts] = useState<CustomDockLayoutEntry[]>(() =>
    loadCustomDockLayouts()
  );
  useEffect(() => {
    persistCustomDockLayouts(customDockLayouts);
  }, [customDockLayouts]);
  useEffect(() => {
    saveUiPreferences(uiPrefs);
    applyUiPreferencesToDocument(uiPrefs);
  }, [uiPrefs]);
  useEffect(() => {
    const syncShortcuts = () => {
      customShortcutsRef.current = loadCustomShortcuts();
    };
    window.addEventListener(SHORTCUTS_UPDATED_EVENT, syncShortcuts);
    return () => window.removeEventListener(SHORTCUTS_UPDATED_EVENT, syncShortcuts);
  }, []);
  useEffect(() => {
    const electronApi = (window as unknown as {
      electronAPI?: {
        onRequestClose?: (cb: () => void) => () => void;
        confirmClose?: () => void;
      };
    }).electronAPI;
    if (!electronApi?.onRequestClose) return;
    return electronApi.onRequestClose(() => {
      const dirtyTabs = tabsRef.current.filter((t) =>
        t.id === activeTabIdRef.current ? isDirtyRef.current : t.isDirty
      );
      if (dirtyTabs.length === 0) {
        electronApi.confirmClose?.();
        return;
      }
      pendingCloseQueueRef.current = dirtyTabs.slice(1).map((t) => t.id);
      setPendingCloseTabId(dirtyTabs[0].id);
    });
  }, []);
  const [splitterReadout, setSplitterReadout] = useState<{
    x: number;
    y: number;
    label: string;
  } | null>(null);
  const [studioDockLayout, setStudioDockLayout] = useState<StudioDockLayoutState>(() => {
    try {
      const hasSaved = typeof window !== 'undefined' && Boolean(window.localStorage.getItem(STUDIO_DOCK_STORAGE_KEY));
      const base = hasSaved ? loadStudioDockLayout() : setAllRightPanelsAutoHide(applyRightStripLayout(loadStudioDockLayout()), true);
      const linkedSide = getPanelStripLinkedSide(getPanelStripState(base));
      const synced = migrateStripPanelsToSide(base, linkedSide);
      const pinnedSideIds = RIGHT_STRIP_PANEL_ORDER.filter((id) => {
        const st = synced.items[id];
        return st && st.visible && st.dock === linkedSide && !st.autoHide;
      });
      if (pinnedSideIds.length > 1) {
        return activateSingleSidePanel(synced, pinnedSideIds[0], linkedSide);
      }
      return synced;
    } catch {
      return setAllRightPanelsAutoHide(applyRightStripLayout(loadStudioDockLayout()), true);
    }
  });
  const studioDockLayoutRef = useRef<StudioDockLayoutState>(studioDockLayout);
  useEffect(() => {
    studioDockLayoutRef.current = studioDockLayout;
    saveStudioDockLayout(studioDockLayout);
  }, [studioDockLayout]);
  useEffect(() => {
    const onWinResize = () => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      setStudioDockLayout((prev) => {
        let changed = false;
        const nextItems = { ...prev.items };
        for (const id of Object.keys(nextItems) as StudioDockItemId[]) {
          const item = nextItems[id];
          if (item.dock !== 'float' || !item.visible) continue;
          const meta = STUDIO_DOCK_META_MAP[id];
          const isToolbar = meta.kind === 'toolbar';
          const boundsW = isToolbar ? window.innerWidth : (rect?.width ?? window.innerWidth);
          const boundsH = isToolbar ? window.innerHeight : (rect?.height ?? window.innerHeight);
          const w = Math.min(item.width, Math.max(180, boundsW - 16));
          const h = item.collapsed ? 36 : isToolbar ? 56 : item.height;
          const clamped = clampFloatingBounds(item.floatX, item.floatY, w, h, boundsW, boundsH);
          if (clamped.x !== item.floatX || clamped.y !== item.floatY) {
            changed = true;
            nextItems[id] = { ...item, floatX: clamped.x, floatY: clamped.y };
          }
        }
        const strip = getPanelStripState(prev);
        let nextStrip = prev.panelStrip;
        if (strip.dock === 'float') {
          const orient = getPanelStripOrientation(strip);
          const clampedStrip = clampPanelStripScreenPos(
            strip.floatX,
            strip.floatY,
            orient,
            window.innerWidth,
            window.innerHeight
          );
          if (clampedStrip.x !== strip.floatX || clampedStrip.y !== strip.floatY) {
            changed = true;
            nextStrip = { ...strip, floatX: clampedStrip.x, floatY: clampedStrip.y };
          }
        }
        return changed ? { ...prev, items: nextItems, panelStrip: nextStrip } : prev;
      });
    };
    window.addEventListener('resize', onWinResize);
    return () => window.removeEventListener('resize', onWinResize);
  }, []);
  const [studioDockDrag, setStudioDockDrag] = useState<ActiveDockDragState | null>(null);
  const [panelStripDrag, setPanelStripDrag] = useState<ActivePanelStripDragState | null>(null);
  const [activeAutoHide, setActiveAutoHide] = useState<ActiveAutoHideState | null>(null);
  const [selectedRightPanelId, setSelectedRightPanelId] = useState<StudioDockItemId | null>(() => {
    const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayout));
    return (
      RIGHT_STRIP_PANEL_ORDER.find((id) => {
        const st = studioDockLayout.items[id];
        return st && st.visible && st.dock === linkedSide && !st.autoHide;
      }) ?? null
    );
  });
  const [rightAutoHideMode, setRightAutoHideMode] = useState<boolean>(false);
  const selectedRightPanelIdRef = useRef<StudioDockItemId | null>(selectedRightPanelId);
  const rightAutoHideModeRef = useRef<boolean>(rightAutoHideMode);
  useEffect(() => {
    selectedRightPanelIdRef.current = selectedRightPanelId;
  }, [selectedRightPanelId]);
  useEffect(() => {
    rightAutoHideModeRef.current = rightAutoHideMode;
  }, [rightAutoHideMode]);
  const autoHideTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    if (!activeAutoHide) return;
    const item = studioDockLayout.items[activeAutoHide.id];
    if (!item || !item.visible || !item.autoHide || item.dock === 'float') {
      setActiveAutoHide(null);
    }
  }, [activeAutoHide, studioDockLayout]);
  const openSeparatePanel = useCallback((panelId: StudioDockItemId) => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    setActiveAutoHide(null);
    setSelectedRightPanelId(panelId);
    setRightAutoHideMode(false);
    setStudioDockLayout((prev) =>
      activateSingleSidePanel(prev, panelId, getPanelStripLinkedSide(getPanelStripState(prev)))
    );
  }, []);
  const toggleSeparatePanel = useCallback((panelId: StudioDockItemId) => {
    if (autoHideTimerRef.current !== null) {
      window.clearTimeout(autoHideTimerRef.current);
      autoHideTimerRef.current = null;
    }
    setActiveAutoHide(null);
    const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
    const cur = studioDockLayoutRef.current.items[panelId];
    const isExpanded = Boolean(cur && cur.visible && cur.dock === linkedSide && !cur.autoHide);
    if (isExpanded) {
      setSelectedRightPanelId(null);
      setRightAutoHideMode(false);
      setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, panelId));
    } else {
      setSelectedRightPanelId(panelId);
      setRightAutoHideMode(false);
      setStudioDockLayout((prev) => activateSingleSidePanel(prev, panelId, linkedSide));
    }
  }, []);
  const openSeparatePanelForTab = useCallback(
    (tab: RightPanelTab, toggle = false) => {
      const map: Record<RightPanelTab, StudioDockItemId> = {
        layers: 'panel_layers',
        properties: 'panel_properties',
        civil3d: 'panel_civil_3d',
        blocks: 'panel_blocks',
        groups: 'panel_groups',
        xrefs: 'panel_xrefs',
        markups: 'panel_actions',
        design: 'panel_drawing_settings',
        explorer: 'panel_drawings',
      };
      const panelId = map[tab] ?? 'panel_layers';
      if (toggle) {
        toggleSeparatePanel(panelId);
      } else {
        openSeparatePanel(panelId);
      }
    },
    [openSeparatePanel, toggleSeparatePanel]
  );
  const [studioRailToolModal, setStudioRailToolModal] = useState<RailToolModalId | null>(null);
  const [studioPlatformHubTab, setStudioPlatformHubTab] = useState<PlatformHubTab | null>(null);
  const [studioRailWorkspaceActive, setStudioRailWorkspaceActive] = useState(false);
  const studioCommandInputRef = useRef<HTMLInputElement | null>(null);
  const [workspacePreset, setWorkspacePreset] = useState<WorkspacePreset>(
    bootWorkspaceProfile.basePreset
  );
  const [moduleMode, setModuleMode] = useState<WorkspaceModuleMode>(
    bootIsWorld3d ? '2d' : bootWorkspaceProfile.moduleMode
  );
  const [selectedSolidIds, setSelectedSolidIds] = useState<Set<string>>(new Set());
  const [transform3dMode, setTransform3dMode] = useState<'translate' | 'rotate' | 'scale'>('translate');
  const [view3dPresetRequest, setView3dPresetRequest] = useState<{ preset: Cad3DViewPreset; seq: number } | null>(null);
  const [ribbonTab, setRibbonTab] = useState<RibbonTabId>(() => {
    const startLay =
      initialActiveTab.doc.layouts.find((l) => l.id === initialActiveTab.doc.activeLayoutId) ||
      initialActiveTab.doc.layouts[0];
    if (startLay && !startLay.isModel) return 'Layout';
    if (bootWorkspaceProfile.basePreset === 'world3d') return 'Civil 3D';
    return bootWorkspaceProfile.moduleMode === '3d' ? '3D Modeling' : 'Home';
  });
  const [ribbonCollapsed, setRibbonCollapsed] = useState(bootWorkspaceProfile.ribbonCollapsed);
  const [showFileTabs, setShowFileTabs] = useState(bootWorkspaceProfile.showFileTabs);
  const [showLayoutTabs, setShowLayoutTabs] = useState(bootWorkspaceProfile.showLayoutTabs);
  const [showCommandLine, setShowCommandLine] = useState(bootWorkspaceProfile.showCommandLine);
  const [cleanScreen, setCleanScreen] = useState(false);

  const handleChangeUiShell = useCallback((next: 'studio' | 'classic') => {
    setUiShell(next);
    try {
      window.localStorage.setItem('cadmaster_ui_shell_v1', next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleChangeThemePref = useCallback((next: UiThemePreference) => {
    setThemePref(next);
    saveThemePreference(next);
    setResolvedTheme(resolveUiTheme(next));
  }, []);

  useEffect(() => {
    const sync = () => setResolvedTheme(resolveUiTheme(themePref));
    sync();
    if (themePref !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [themePref]);

  const handleChangeModelWorkspaceBg = useCallback((hex: string | null) => {
    const normalized = hex && hex.trim() ? hex.trim().toLowerCase() : null;
    const effectiveBg = resolveModelWorkspaceBg(normalized);
    const isDefault = effectiveBg === DEFAULT_MODEL_WORKSPACE_BG && normalized === null;
    const storedVal = isDefault ? null : effectiveBg;
    saveModelWorkspaceBg(storedVal);
    modelWorkspaceBgRef.current = storedVal;
    setModelWorkspaceBg(storedVal);
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--cm-canvas-bg', effectiveBg);
    }
    const nextCrosshair = isLightWorkspaceColor(effectiveBg) ? '#0f172a' : '#ffffff';
    setDoc((prev) => {
      const nextDoc = applyWorkspaceBgToDoc(prev, effectiveBg, nextCrosshair);
      if (nextDoc !== prev) {
        docRef.current = nextDoc;
      }
      return nextDoc;
    });
    setTabs((prev) => applyWorkspaceBgToTabs(prev, effectiveBg, nextCrosshair));
  }, []);

  useEffect(() => {
    applyThemeToDocument(resolvedTheme);
    // Model workspace color stays dark by default (#02060c) or keeps the user's custom color,
    // independent of whether the UI shell is Light or Dark.
    const nextBg = resolveModelWorkspaceBg(modelWorkspaceBg);
    const nextCrosshair = isLightWorkspaceColor(nextBg) ? '#0f172a' : '#ffffff';
    const nextPaperBg = uiShell === 'studio' ? STUDIO_PAPER_BACKDROP[resolvedTheme] : undefined;
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--cm-canvas-bg', nextBg);
    }
    setDoc((prev) => {
      const targetPaper = nextPaperBg ?? prev.settings.paperBackgroundColor;
      if (
        prev.settings.backgroundColor === nextBg &&
        prev.settings.crosshairColor === nextCrosshair &&
        prev.settings.paperBackgroundColor === targetPaper
      ) {
        return prev;
      }
      const nextDoc: DrawingDocument = {
        ...prev,
        settings: {
          ...prev.settings,
          backgroundColor: nextBg,
          crosshairColor: nextCrosshair,
          ...(nextPaperBg ? { paperBackgroundColor: nextPaperBg } : {}),
        },
      };
      docRef.current = nextDoc;
      return nextDoc;
    });
    setTabs((prev) =>
      prev.map((tab) => {
        const targetPaper = nextPaperBg ?? tab.doc.settings.paperBackgroundColor;
        if (
          tab.doc.settings.backgroundColor === nextBg &&
          tab.doc.settings.crosshairColor === nextCrosshair &&
          tab.doc.settings.paperBackgroundColor === targetPaper
        ) {
          return tab;
        }
        return {
          ...tab,
          doc: {
            ...tab.doc,
            settings: {
              ...tab.doc.settings,
              backgroundColor: nextBg,
              crosshairColor: nextCrosshair,
              ...(nextPaperBg ? { paperBackgroundColor: nextPaperBg } : {}),
            },
          },
        };
      })
    );
  }, [resolvedTheme, uiShell, modelWorkspaceBg]);
  const [findBarOpen, setFindBarOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatchIndex, setFindMatchIndex] = useState(0);
  const [searchHighlightWorld, setSearchHighlightWorld] = useState<Point2D | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [systemModalState, setSystemModalState] = useState<{
    modal: Exclude<ActiveCadSystemModal, null>;
    entityId?: string;
    blockName?: string;
    attdefPoint?: Point2D;
  } | null>(null);
  const openSystemModal = useCallback(
    (
      modal: Exclude<ActiveCadSystemModal, null>,
      opts?: { entityId?: string; blockName?: string; attdefPoint?: Point2D }
    ) => {
      setSystemModalState({ modal, ...opts });
    },
    []
  );
  const sessionStartMsRef = useRef<number>(Date.now());
  const [actionRecording, setActionRecording] = useState(false);
  const actionRecordingRef = useRef(false);
  actionRecordingRef.current = actionRecording;
  const [recordedSteps, setRecordedSteps] = useState<Array<{ command: string; param?: string }>>([]);
  const [viewHistory, setViewHistory] = useState<ViewportCamera[]>([]);
  const [viewFuture, setViewFuture] = useState<ViewportCamera[]>([]);
  const recordCameraHistory = useCallback((prevCam: ViewportCamera) => {
    setViewHistory((h) => [...h.slice(-24), { ...prevCam }]);
    setViewFuture([]);
  }, []);
  const [toolbarConfig, setToolbarConfig] = useState<WorkspaceToolbarConfig>(() =>
    cloneToolbarConfig(bootWorkspaceProfile.toolbarConfig)
  );
  const [toolbarCustomizeTab, setToolbarCustomizeTab] = useState<ToolbarId>('draw');
  const [textModalPrompt, setTextModalPrompt] = useState<{
    title: string;
    defaultVal: string;
    hint?: string;
    onConfirm: (val: string) => void;
  } | null>(null);
  const [leaderDraftOpts, setLeaderDraftOpts] = useState<LeaderDraftOptions>(() =>
    leaderOptionsFromStyle(undefined, 180, true, 'txt_standard')
  );
  const leaderDraftOptsRef = useRef<LeaderDraftOptions>(leaderDraftOpts);
  const updateLeaderDraftOpts = useCallback(
    (updater: LeaderDraftOptions | ((prev: LeaderDraftOptions) => LeaderDraftOptions)) => {
      setLeaderDraftOpts((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        leaderDraftOptsRef.current = next;
        return next;
      });
    },
    []
  );
  const [leaderEditorState, setLeaderEditorState] = useState<{
    mode: 'create' | 'edit';
    isMulti: boolean;
    entityId?: string;
    points?: Point2D[];
    contentFirstAnchor?: Point2D;
    initialText: string;
    initialOptions: LeaderDraftOptions;
    initialSide?: 'left' | 'right';
    branchCount?: number;
  } | null>(null);
  const [arrayModalOpen, setArrayModalOpen] = useState(false);
  const [pendingArrayCenter, setPendingArrayCenter] = useState<Point2D | null>(null);
  const [pendingGdtFrames, setPendingGdtFrames] = useState<GdtFrameRow[] | null>(null);
  const pendingGdtFramesRef = useRef<GdtFrameRow[] | null>(null);
  pendingGdtFramesRef.current = pendingGdtFrames;
  const [spotTextEdit, setSpotTextEdit] = useState<{
    entityId: string;
    worldAnchor: Point2D;
  } | null>(null);
  const [quickPropsEnabled, setQuickPropsEnabled] = useState<boolean>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('cadmaster_qp_enabled_v1') : null;
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [spotObjectDismissedSig, setSpotObjectDismissedSig] = useState<string>('');
  const toggleQuickProps = useCallback(() => {
    setQuickPropsEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('cadmaster_qp_enabled_v1', next ? '1' : '0');
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const [platformMode, setPlatformMode] = useState<WorkspacePlatformMode>('auto');
  const [windowWidth, setWindowWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1440));
  const [mobileSheet, setMobileSheet] = useState<MobileSheetMode>(null);
  const [touchCrosshairMode, setTouchCrosshairMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return navigator.maxTouchPoints > 0 || Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  });
  const [importingLabel, setImportingLabel] = useState<string | null>(null);
  const [importingDetail, setImportingDetail] = useState<string | null>(null);
  const [importingPercent, setImportingPercent] = useState<number | null>(null);
  const [touchBoxSelectMode, setTouchBoxSelectMode] = useState(false);
  const [multiSelectMode, setMultiSelectMode] = useState(() => initialActiveTab.doc.settings.pickAdd !== 0);
  const [showHudGuide, setShowHudGuide] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isWheelZooming, setIsWheelZooming] = useState(false);
  const [measureResult, setMeasureResult] = useState<{
    title: string;
    metrics: Array<{ label: string; value: string }>;
    copyText: string;
  } | null>(null);
  const [measureCopied, setMeasureCopied] = useState(false);
  const [selectionCycleMenu, setSelectionCycleMenu] = useState<{
    screenX: number;
    screenY: number;
    hits: CadEntity[];
    additive: boolean;
    inCmdSelect: boolean;
  } | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<{
    screenX: number;
    screenY: number;
    summary: EntityHoverSummary;
    overlapIndex: number;
    overlapTotal: number;
  } | null>(null);
  const [contextOverlapHits, setContextOverlapHits] = useState<CadEntity[]>([]);

  const [recoveryDoc, setRecoveryDoc] = useState<DrawingDocument | null>(null);
  const [saveToast, setSaveToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  const [recentRefresh, setRecentRefresh] = useState(0);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [logs, setLogs] = useState<CommandLogEntry[]>([
    { id: 'init1', text: 'CAD MASTER Studio ready. Loaded Building_Plan.dwg (default .dwg · native .cmd supported).', kind: 'info' },
    { id: 'init2', text: 'Click New .DWG (Ctrl+N) to start drafting a .DWG file directly in Model Space, or open any .DWG/.DXF in FastView.', kind: 'info' },
  ]);

  const docRef = useRef<DrawingDocument>(doc);
  docRef.current = doc;
  const tabsRef = useRef<DrawingTab[]>(tabs);
  tabsRef.current = tabs;
  const undoStackRef = useRef<DrawingDocument[]>(undoStack);
  const deltaUndoByTabRef = useRef<Map<string, DeltaUndoStack>>(new Map());
  const getActiveDeltaUndo = useCallback(() => {
    const id = activeTabIdRef.current || '__default__';
    let stack = deltaUndoByTabRef.current.get(id);
    if (!stack) {
      stack = new DeltaUndoStack(150);
      deltaUndoByTabRef.current.set(id, stack);
    }
    return stack;
  }, []);
  undoStackRef.current = undoStack;
  const redoStackRef = useRef<DrawingDocument[]>(redoStack);
  redoStackRef.current = redoStack;

  useEffect(() => {
    const onOnline = () => {
      const queued = listPendingSyncJobs();
      if (queued.length > 0) {
        showSaveToast(
          `Back online: ${queued.length} queued cloud sync job(s) ready in Cloud Sync.`,
          'success'
        );
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);
  const isDirtyRef = useRef<boolean>(isDirty);
  isDirtyRef.current = isDirty;
  const cameraRef = useRef<ViewportCamera>(camera);
  cameraRef.current = camera;
  const selectedIdsRef = useRef<Set<string>>(selectedIds);
  selectedIdsRef.current = selectedIds;
  const isolatedHiddenIdsRef = useRef<Set<string>>(isolatedHiddenIds);
  isolatedHiddenIdsRef.current = isolatedHiddenIds;
  const activeTabIdRef = useRef<string>(activeTabId);
  activeTabIdRef.current = activeTabId;
  const activeCommandRef = useRef<ActiveCommandSession | null>(activeCommand);
  activeCommandRef.current = activeCommand;
  const lastLinearDimRef = useRef<DimensionEntity | null>(lastLinearDim);
  lastLinearDimRef.current = lastLinearDim;
  const activeViewportIdRef = useRef<string | null>(activeViewportId);
  activeViewportIdRef.current = activeViewportId;
  const selectedViewportIdRef = useRef<string | null>(selectedViewportId);
  selectedViewportIdRef.current = selectedViewportId;
  const cursorScreenRef = useRef<Point2D | null>(null);
  const cursorWorldRef = useRef<Point2D>({ x: 0, y: 0 });
  const snapResultRef = useRef<SnapResult | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const overlapCountRef = useRef<number>(0);
  const shiftKeyPressedRef = useRef<boolean>(false);
  const hotGripRef = useRef<{ entityId: string; gripIndex: number } | null>(null);
  const hotViewportGripRef = useRef<{ viewportId: string; gripIndex: number } | null>(null);
  const leaderEditorEntityIdRef = useRef<string | null>(null);
  leaderEditorEntityIdRef.current =
    leaderEditorState?.mode === 'edit'
      ? leaderEditorState.entityId || null
      : spotTextEdit?.entityId || null;
  const reducedMotionRef = useRef<boolean>(false);
  const scheduleCanvasRenderRef = useRef<(() => void) | null>(null);
  const renderNowRef = useRef<(() => void) | null>(null);
  const cameraAnimRef = useRef<{
    from: ViewportCamera;
    to: ViewportCamera;
    startMs: number;
    durationMs: number;
  } | null>(null);
  const cameraAnimRafRef = useRef<number | null>(null);
  const searchPingUntilRef = useRef<number>(0);
  const [anipathState, setAnipathState] = useState<{
    active: boolean;
    mode: '2d' | '3d';
    paused: boolean;
    loop: boolean;
    index: number;
    total: number;
    label: string;
  } | null>(null);
  const anipathStateRef = useRef(anipathState);
  anipathStateRef.current = anipathState;
  const anipathRafRef = useRef<number | null>(null);
  const anipathClockRef = useRef<{ elapsedMs: number; lastTs: number }>({
    elapsedMs: 0,
    lastTs: 0,
  });
  const leaderHoverAnimRef = useRef<{
    entityId: string;
    armIndex: number;
    progress: number;
    mode: 'hover' | 'select' | 'add' | 'remove' | 'edit';
    lastTs: number;
  }>({
    entityId: '',
    armIndex: -1,
    progress: 0,
    mode: 'hover',
    lastTs: 0,
  });
  const selectionBoxRef = useRef<{
    startScreen: Point2D;
    currentScreen: Point2D;
    subtract?: boolean;
    forceCrossing?: boolean;
  } | null>(null);
  const selectionLassoRef = useRef<{
    startScreen: Point2D;
    pointsScreen: Point2D[];
    isCrossing: boolean;
    subtract?: boolean;
  } | null>(null);
  const selectionCycleHoverIdRef = useRef<string | null>(null);
  const selectionBoxDraggingRef = useRef<boolean>(false);
  const selectionBoxIgnoreNextMouseUpRef = useRef<boolean>(false);
  const previousSelectionIdsRef = useRef<Set<string>>(new Set());
  const prevActiveSelectionSnapshotRef = useRef<Set<string>>(new Set());
  const selectionCycleIndexRef = useRef<number>(0);
  const lastPickClickRef = useRef<LastPickClickState | null>(null);
  const lastHoverTooltipIdRef = useRef<string | null>(null);
  const bodyDragMoveRef = useRef<{
    active: boolean;
    moved: boolean;
    startScreen: Point2D;
    startWorld: Point2D;
    snapshotDoc: DrawingDocument;
    entityIds: Set<string>;
    isModelSpace: boolean;
    layoutId: string;
  } | null>(null);
  const touchAnchorScreenRef = useRef<Point2D | null>(null);
  const isPanningRef = useRef<boolean>(false);
  const isWheelZoomingRef = useRef<boolean>(false);
  const wheelThrottleTimerRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const cameraSyncTimerRef = useRef<number | null>(null);
  const visibleEntitiesRef = useRef<CadEntity[]>([]);
  const hasLinearOrAlignedDimRef = useRef<boolean>(false);
  const cachedVisDocRef = useRef<DrawingDocument | null>(null);
  const cachedVisVpIdRef = useRef<string | null>(null);
  const cachedVisHiddenRef = useRef<ReadonlySet<string> | null>(null);
  const coordReadoutRef = useRef<HTMLDivElement | null>(null);
  const slideGhostCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const layoutSlideTimerRef = useRef<number | null>(null);
  const layoutSlideSeqRef = useRef<number>(0);
  const [layoutSlideTransition, setLayoutSlideTransition] = useState<{
    key: number;
    dir: 1 | -1;
  } | null>(null);
  const layoutTabsScrollRef = useRef<HTMLDivElement | null>(null);
  const layoutTabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [layoutTabIndicator, setLayoutTabIndicator] = useState<{
    left: number;
    width: number;
  } | null>(null);
  const dwgCounterRef = useRef<number>(
    initialTabs.reduce((max, t) => {
      const m = /^Drawing(\d+)\.dwg$/i.exec(t.doc.metadata.filename);
      return m ? Math.max(max, Number(m[1]) + 1) : max;
    }, 1)
  );
  const saveToastTimerRef = useRef<number | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const tabFileTargetsRef = useRef<Map<string, FileSaveTarget>>(
    (() => {
      const map = new Map<string, FileSaveTarget>();
      for (const t of initialTabs) {
        if (t.diskFilePath && t.diskFileFormat) {
          map.set(t.id, {
            kind: 'electron',
            filePath: t.diskFilePath,
            fileName: t.doc.metadata.filename,
            format: t.diskFileFormat,
          });
        }
      }
      return map;
    })()
  );
  const importFileObjectRef = useRef<((file: File, target?: FileSaveTarget | null) => Promise<void>) | null>(null);
  const importFileAsBlockRef = useRef<((file: File) => Promise<void>) | null>(null);
  const pendingFileOpenModeRef = useRef<'open' | 'insert_block'>('open');
  const triggerInsertAssetPickerRef = useRef<
    ((kind: 'dwgattach' | 'dwfattach' | 'dgnattach' | 'pdfattach' | 'imageattach' | '3dsin' | 'acisin' | 'dxbin' | 'wmfin') => void) | null
  >(null);
  const insertAssetModeRef = useRef<
    'dwgattach' | 'dwfattach' | 'dgnattach' | 'pdfattach' | 'imageattach' | '3dsin' | 'acisin' | 'dxbin' | 'wmfin'
  >('dwgattach');
  const insertAssetInputRef = useRef<HTMLInputElement | null>(null);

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
  const gripDragRef = useRef<{
    active: boolean;
    entityId: string;
    gripIndex: number;
    snapshotDoc: DrawingDocument;
    originWorld: Point2D;
    targetWorld: Point2D;
    startScreen: Point2D;
    clickMode: boolean;
  } | null>(null);
  const viewportGripDragRef = useRef<{
    active: boolean;
    viewportId: string;
    gripIndex: number;
    snapshotDoc: DrawingDocument;
    originWorld: Point2D;
    targetWorld: Point2D;
    startScreen: Point2D;
    clickMode: boolean;
  } | null>(null);
  const [maximizedViewportId, setMaximizedViewportId] = useState<string | null>(null);
  const maximizedViewportIdRef = useRef<string | null>(null);
  const vpMaxRestoreRef = useRef<{
    layoutId: string;
    camera: ViewportCamera;
    prevActiveVpId: string | null;
  } | null>(null);
  const [contextViewportId, setContextViewportId] = useState<string | null>(null);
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
        diskFilePath: t.diskFilePath,
        diskFileFormat: t.diskFileFormat,
        hasSavedOnce: t.hasSavedOnce,
        lastSaveFormat: t.lastSaveFormat,
      })),
      savedAt: new Date().toISOString(),
    });
  }, []);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const t of initialTabs) {
        if (tabFileTargetsRef.current.has(t.id)) continue;
        const restoredHandle = await loadTabFileHandle(t.id);
        if (cancelled) return;
        if (restoredHandle) {
          tabFileTargetsRef.current.set(t.id, restoredHandle);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialTabs]);

  const bindTabFileTarget = useCallback((tabId: string, target: FileSaveTarget | null) => {
    if (target) {
      tabFileTargetsRef.current.set(tabId, target);
      if (target.kind === 'handle') {
        void saveTabFileHandle(tabId, target.handle, target.format);
      } else {
        void deleteTabFileHandle(tabId);
      }
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? {
                ...t,
                diskFilePath: target.kind === 'electron' ? target.filePath : undefined,
                diskFileFormat: target.kind === 'electron' ? target.format : undefined,
              }
            : t
        )
      );
    } else {
      tabFileTargetsRef.current.delete(tabId);
      void deleteTabFileHandle(tabId);
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, diskFilePath: undefined, diskFileFormat: undefined } : t))
      );
    }
  }, []);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    saveToolbarConfig(toolbarConfig);
  }, [toolbarConfig]);

  useEffect(() => {
    savePanelDockConfig(panelDockConfig);
  }, [panelDockConfig]);

  useEffect(() => {
    saveWorkspaceSystemState(workspaceSystem);
  }, [workspaceSystem]);

  const toolbarConfigRef = useRef(toolbarConfig);
  toolbarConfigRef.current = toolbarConfig;
  const panelDockConfigRef = useRef(panelDockConfig);
  panelDockConfigRef.current = panelDockConfig;
  const workspacePresetRef = useRef(workspacePreset);
  workspacePresetRef.current = workspacePreset;
  const moduleModeRef = useRef(moduleMode);
  moduleModeRef.current = moduleMode;
  const ribbonCollapsedRef = useRef(ribbonCollapsed);
  ribbonCollapsedRef.current = ribbonCollapsed;
  const showFileTabsRef = useRef(showFileTabs);
  showFileTabsRef.current = showFileTabs;
  const showLayoutTabsRef = useRef(showLayoutTabs);
  showLayoutTabsRef.current = showLayoutTabs;
  const showCommandLineRef = useRef(showCommandLine);
  showCommandLineRef.current = showCommandLine;
  const skipNextWorkspaceAutoSaveRef = useRef(true);

  const captureCurrentWorkspaceSnapshot = useCallback((): WorkspaceSnapshot => ({
    basePreset: workspacePresetRef.current,
    moduleMode: moduleModeRef.current,
    ribbonCollapsed: ribbonCollapsedRef.current,
    showFileTabs: showFileTabsRef.current,
    showLayoutTabs: showLayoutTabsRef.current,
    showCommandLine: showCommandLineRef.current,
    toolbarConfig: cloneToolbarConfig(toolbarConfigRef.current),
    panelDockConfig: clonePanelDockConfig(panelDockConfigRef.current),
  }), []);

  useEffect(() => {
    if (skipNextWorkspaceAutoSaveRef.current) {
      skipNextWorkspaceAutoSaveRef.current = false;
      return;
    }
    if (!workspaceSystemRef.current.autoSaveChanges) return;
    const snap = captureCurrentWorkspaceSnapshot();
    setWorkspaceSystem((prev) =>
      updateProfileSnapshotInState(prev, prev.activeWorkspaceId, snap)
    );
  }, [
    toolbarConfig,
    panelDockConfig,
    workspacePreset,
    moduleMode,
    ribbonCollapsed,
    showFileTabs,
    showLayoutTabs,
    showCommandLine,
    captureCurrentWorkspaceSnapshot,
  ]);

  const applyResolvedProfileToUi = useCallback(
    (profile: WorkspaceProfile) => {
      skipNextWorkspaceAutoSaveRef.current = true;
      setWorkspaceMode('edit');
      setWorkspacePreset(profile.basePreset);
      setToolbarConfig(cloneToolbarConfig(profile.toolbarConfig));
      setPanelDockConfig(clonePanelDockConfig(profile.panelDockConfig));
      setRibbonCollapsed(profile.ribbonCollapsed);
      setShowFileTabs(profile.showFileTabs);
      setShowLayoutTabs(profile.showLayoutTabs);
      setShowCommandLine(profile.showCommandLine);

      const isWorld3d = profile.id === 'world3d' || profile.basePreset === 'world3d';
      const curDoc = docRef.current;
      const curLay = curDoc.layouts.find((l) => l.id === curDoc.activeLayoutId);
      setModuleMode(isWorld3d ? '2d' : profile.moduleMode);
      if (profile.moduleMode !== '2d' || isWorld3d) {
        if (curLay && !curLay.isModel) {
          // Switch back to Model Space when activating 3D Modeling / Split workspace
          const modelLay = curDoc.layouts.find((l) => l.isModel);
          if (modelLay) {
            setDoc((d) => ({ ...d, activeLayoutId: modelLay.id }));
          }
        }
        setRibbonTab(
          isWorld3d
            ? 'Civil 3D'
            : profile.moduleMode === '3d'
              ? '3D Modeling'
              : 'Home'
        );
      } else {
        if (curLay && !curLay.isModel) {
          setRibbonTab((prev) => (prev === 'Layout' || prev === 'Layout Tools' ? prev : 'Layout'));
        } else {
          setRibbonTab((prev) => (prev === '3D Modeling' || prev === 'Civil 3D' || prev === 'Layout' || prev === 'Layout Tools' ? 'Home' : prev));
        }
      }
      if (isWorld3d) {
        const patchSettings = (d: DrawingDocument): DrawingDocument => ({
          ...d,
          settings: {
            ...d.settings,
            visualStyle: '2d_wireframe',
            visualStyle3d: 'wireframe_3d',
            projection3d: 'orthographic',
            viewRotationDeg: 0,
          },
        });
        setDoc(patchSettings);
        setTabs((prev) =>
          prev.map((t) => (t.id === activeTabId ? { ...t, doc: patchSettings(t.doc) } : t))
        );
        setView3dPresetRequest((prev) => ({ preset: 'top', seq: (prev?.seq || 0) + 1 }));
      }
    },
    [activeTabId]
  );

  const applyWorkspaceProfileById = useCallback(
    (targetId: string) => {
      const snap = captureCurrentWorkspaceSnapshot();
      const { nextState, targetProfile } = switchWorkspaceInState(
        workspaceSystemRef.current,
        targetId,
        snap
      );
      setWorkspaceSystem(nextState);
      applyResolvedProfileToUi(targetProfile);
      appendLog(`Workspace switched to "${targetProfile.name}".`, 'info');
    },
    [appendLog, applyResolvedProfileToUi, captureCurrentWorkspaceSnapshot]
  );

  const handleSaveCurrentWorkspaceAs = useCallback(
    (name: string, overwriteId?: string) => {
      const snap = captureCurrentWorkspaceSnapshot();
      const { nextState, savedProfile } = saveCurrentAsWorkspaceProfile(
        workspaceSystemRef.current,
        name,
        snap,
        overwriteId
      );
      setWorkspaceSystem(nextState);
      showSaveToast(`Saved workspace "${savedProfile.name}".`, 'success');
      appendLog(`WSSAVE: Saved workspace "${savedProfile.name}".`, 'command');
    },
    [appendLog, captureCurrentWorkspaceSnapshot, showSaveToast]
  );

  const handleResetBuiltInWorkspace = useCallback(
    (id: BuiltInWorkspaceId) => {
      const { nextState, resetProfile } = resetBuiltInWorkspaceProfile(
        workspaceSystemRef.current,
        id
      );
      setWorkspaceSystem(nextState);
      if (nextState.activeWorkspaceId === id) {
        applyResolvedProfileToUi(resetProfile);
      }
      showSaveToast(`Reset "${resetProfile.name}" to defaults.`, 'success');
      appendLog(`Reset built-in workspace "${resetProfile.name}" to factory defaults.`, 'info');
    },
    [appendLog, applyResolvedProfileToUi, showSaveToast]
  );

  const openCustomizeToolbar = useCallback((id: ToolbarId) => {
    setToolbarCustomizeTab(id);
    setActiveModal('toolbar_customize');
  }, []);

  const updateSingleToolbarConfig = useCallback((id: ToolbarId, next: SingleToolbarConfig) => {
    setToolbarConfig((prev) => ({ ...prev, [id]: next }));
  }, []);

  // Persist UI Architecture & broadcast live cross-tab updates
  useEffect(() => {
    saveUiArchitecture(uiArch);
    if (!uiArch.crossTabSync) return;
    if (suppressSyncBroadcastRef.current) return;
    broadcastUiSync('ui_arch', uiArch);
  }, [uiArch]);

  useEffect(() => {
    if (!uiArch.crossTabSync || suppressSyncBroadcastRef.current) return;
    broadcastUiSync('toolbar_config', toolbarConfig);
  }, [toolbarConfig, uiArch.crossTabSync]);

  useEffect(() => {
    if (!uiArch.crossTabSync || suppressSyncBroadcastRef.current) return;
    broadcastUiSync('panel_dock', panelDockConfig);
  }, [panelDockConfig, uiArch.crossTabSync]);

  useEffect(() => {
    if (!uiArch.crossTabSync || suppressSyncBroadcastRef.current) return;
    broadcastUiSync('chrome_vis', {
      showFileTabs,
      showLayoutTabs,
      showCommandLine,
      ribbonCollapsed,
      cleanScreen,
    });
  }, [showFileTabs, showLayoutTabs, showCommandLine, ribbonCollapsed, cleanScreen, uiArch.crossTabSync]);

  useEffect(() => {
    if (!uiArch.crossTabSync) return;
    return subscribeUiSync((msg) => {
      suppressSyncBroadcastRef.current = true;
      try {
        if (msg.kind === 'ui_arch') {
          setUiArch(msg.payload as UiArchitectureState);
        } else if (msg.kind === 'toolbar_config') {
          setToolbarConfig(msg.payload as WorkspaceToolbarConfig);
        } else if (msg.kind === 'panel_dock') {
          setPanelDockConfig(msg.payload as WorkspacePanelDockConfig);
        } else if (msg.kind === 'chrome_vis') {
          const patch = msg.payload as UiChromeVisibilityPatch;
          if (typeof patch.showFileTabs === 'boolean') setShowFileTabs(patch.showFileTabs);
          if (typeof patch.showLayoutTabs === 'boolean') setShowLayoutTabs(patch.showLayoutTabs);
          if (typeof patch.showCommandLine === 'boolean') setShowCommandLine(patch.showCommandLine);
          if (typeof patch.ribbonCollapsed === 'boolean') setRibbonCollapsed(patch.ribbonCollapsed);
          if (typeof patch.cleanScreen === 'boolean') setCleanScreen(patch.cleanScreen);
        }
      } finally {
        window.setTimeout(() => {
          suppressSyncBroadcastRef.current = false;
        }, 0);
      }
    });
  }, [uiArch.crossTabSync]);

  const resolveDockZoneForPoint = useCallback(
    (
      kind: 'toolbar' | 'panel' | 'command_line',
      clientX: number,
      clientY: number
    ): ToolbarDockSide | PanelDockSide | CommandLineDockSide => {
      const ws = workspaceRef.current?.getBoundingClientRect();
      return resolveDockTarget(kind, clientX, clientY, ws);
    },
    []
  );

  const startToolbarDrag = useCallback<StartToolbarDragHandler>(
    (toolbarId, clientX, clientY, grabOffsetX, grabOffsetY) => {
      if (uiArch.lockUi) return;
      const initialDock = resolveDockZoneForPoint('toolbar', clientX, clientY);
      setActiveDockDrag({
        kind: 'toolbar',
        toolbarId,
        label: TOOLBAR_DISPLAY_LABELS[toolbarId] || 'Toolbar',
        targetDock: initialDock,
        pointerX: clientX,
        pointerY: clientY,
        grabOffsetX,
        grabOffsetY,
      });

      const onMove = (ev: PointerEvent) => {
        const nextDock = resolveDockZoneForPoint('toolbar', ev.clientX, ev.clientY);
        setActiveDockDrag((prev) =>
          prev ? { ...prev, pointerX: ev.clientX, pointerY: ev.clientY, targetDock: nextDock } : prev
        );
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        const dropEl = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-toolbar-id]') as HTMLElement | null;
        const dropToolbarId = dropEl?.dataset?.toolbarId as ToolbarId | undefined;
        const finalDock = resolveDockZoneForPoint('toolbar', ev.clientX, ev.clientY) as ToolbarDockSide;
        const ws = workspaceRef.current?.getBoundingClientRect();
        setActiveDockDrag(null);
        setToolbarConfig((prev) => {
          const cur = prev[toolbarId];
          if (dropToolbarId && dropToolbarId !== toolbarId && prev[dropToolbarId]?.dock !== 'floating') {
            return reorderToolbarWithinDock(prev, toolbarId, dropToolbarId, prev[dropToolbarId].dock);
          }
          if (finalDock === 'floating' && ws) {
            const floatX = Math.max(8, Math.min(Math.max(8, ws.width - 140), Math.round(ev.clientX - ws.left - grabOffsetX)));
            const floatY = Math.max(8, Math.min(Math.max(8, ws.height - 44), Math.round(ev.clientY - ws.top - grabOffsetY)));
            return {
              ...prev,
              [toolbarId]: { ...cur, dock: 'floating', floatX, floatY },
            };
          }
          return {
            ...prev,
            [toolbarId]: { ...cur, dock: finalDock },
          };
        });
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [resolveDockZoneForPoint, uiArch.lockUi]
  );

  const startCommandLineDrag = useCallback(
    (clientX: number, clientY: number, grabOffsetX: number, grabOffsetY: number) => {
      if (uiArch.lockUi) return;
      const initialDock = resolveDockZoneForPoint('command_line', clientX, clientY) as CommandLineDockSide;
      setActiveDockDrag({
        kind: 'command_line',
        label: 'Command Line',
        targetDock: initialDock,
        pointerX: clientX,
        pointerY: clientY,
        grabOffsetX,
        grabOffsetY,
      });

      const onMove = (ev: PointerEvent) => {
        const nextDock = resolveDockZoneForPoint('command_line', ev.clientX, ev.clientY) as CommandLineDockSide;
        setActiveDockDrag((prev) =>
          prev ? { ...prev, pointerX: ev.clientX, pointerY: ev.clientY, targetDock: nextDock } : prev
        );
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        const finalDock = resolveDockZoneForPoint('command_line', ev.clientX, ev.clientY) as CommandLineDockSide;
        setActiveDockDrag(null);
        setUiArch((prev) => {
          if (finalDock === 'floating') {
            const winW = typeof window !== 'undefined' ? window.innerWidth : 1280;
            const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
            const floatX = Math.max(8, Math.min(Math.max(8, winW - prev.commandLineFloatWidth), Math.round(ev.clientX - grabOffsetX)));
            const floatY = Math.max(40, Math.min(Math.max(40, winH - 64), Math.round(ev.clientY - grabOffsetY)));
            return { ...prev, commandLineDock: 'floating', commandLineFloatX: floatX, commandLineFloatY: floatY };
          }
          return { ...prev, commandLineDock: finalDock };
        });
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [resolveDockZoneForPoint, uiArch.lockUi]
  );

  // Check crash recovery snapshot only if workspace state was not already restored
  useEffect(() => {
    if (bootWorkspace) return;
    const snap = loadAutoRecoverySnapshot();
    if (snap && snap.entities.length > 0 && snap.metadata.filename !== 'Building_Plan.cadmaster') {
      setRecoveryDoc(snap);
    }
  }, [bootWorkspace]);

  // Periodic Autosave + multi-snapshot recovery history
  useEffect(() => {
    let lastSnapshotAt = Date.now();
    const timer = window.setInterval(() => {
      if (isDirty) {
        saveAutoRecoverySnapshot(docRef.current);
        persistWorkspaceNow();
        const recSettings = loadRecoverySettings();
        if (recSettings.enabled && Date.now() - lastSnapshotAt >= recSettings.intervalMinutes * 60_000) {
          saveRecoverySnapshot(docRef.current, 'autosave');
          lastSnapshotAt = Date.now();
        }
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [isDirty, persistWorkspaceNow]);

  // Debounced workspace tab persistence (never triggered by high-frequency camera pan/zoom)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      persistWorkspaceNow();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [tabs, activeTabId, doc, isDirty, persistWorkspaceNow]);

  // Flush workspace state to localStorage before page reload / close
  useEffect(() => {
    const flush = () => {
      persistWorkspaceNow();
      if (isDirtyRef.current) {
        saveAutoRecoverySnapshot(docRef.current);
        saveRecoverySnapshot(docRef.current, 'crash_guard');
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      if (saveToastTimerRef.current !== null) {
        window.clearTimeout(saveToastTimerRef.current);
      }
      if (cameraSyncTimerRef.current !== null) {
        window.clearTimeout(cameraSyncTimerRef.current);
      }
      if (wheelThrottleTimerRef.current !== null) {
        window.clearTimeout(wheelThrottleTimerRef.current);
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, [persistWorkspaceNow]);

  // Keep active drawing tab's filename, entity count & dirty badge synced live without camera churn
  useEffect(() => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTabId ? { ...t, doc, isDirty } : t))
    );
  }, [activeTabId, doc, isDirty]);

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
    const activeBg = resolveModelWorkspaceBg(modelWorkspaceBgRef.current);
    const activeCrosshair = isLightWorkspaceColor(activeBg) ? '#0f172a' : '#ffffff';
    const syncedDoc: DrawingDocument =
      target.doc.settings.backgroundColor === activeBg &&
      target.doc.settings.crosshairColor === activeCrosshair
        ? target.doc
        : {
            ...target.doc,
            settings: {
              ...target.doc.settings,
              backgroundColor: activeBg,
              crosshairColor: activeCrosshair,
            },
          };
    docRef.current = syncedDoc;
    undoStackRef.current = target.undoStack;
    redoStackRef.current = target.redoStack;
    isDirtyRef.current = target.isDirty;
    activeTabIdRef.current = target.id;
    cameraRef.current = target.camera;
    activeViewportIdRef.current = null;
    selectedViewportIdRef.current = null;
    hoveredIdRef.current = null;
    overlapCountRef.current = 0;
    snapResultRef.current = null;
    hotGripRef.current = null;
    hotViewportGripRef.current = null;
    selectionBoxRef.current = null;
    selectionLassoRef.current = null;
    selectionCycleHoverIdRef.current = null;
    selectionBoxDraggingRef.current = false;
    selectionBoxIgnoreNextMouseUpRef.current = false;
    setSelectionCycleMenu(null);
    setIsTwoClickBoxSelecting(false);
    setActiveTabId(target.id);
    setDoc(syncedDoc);
    setUndoStack(target.undoStack);
    setRedoStack(target.redoStack);
    setIsDirty(target.isDirty);
    setCamera(target.camera);
    setSelectedIds(new Set(target.selectedIds));
    setIsolatedHiddenIds(new Set());
    setSelectedSolidIds(new Set());
    setActiveViewportId(null);
    setSelectedViewportId(null);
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
      const baseDoc = createBlankDwgDocument(filename);
      const activeBg = resolveModelWorkspaceBg(modelWorkspaceBgRef.current);
      const newDoc: DrawingDocument = {
        ...baseDoc,
        settings: {
          ...baseDoc.settings,
          backgroundColor: activeBg,
          crosshairColor: isLightWorkspaceColor(activeBg) ? '#0f172a' : '#ffffff',
        },
      };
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
        hasSavedOnce: false,
        lastSaveFormat: 'dwg_2018',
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
    (targetId: string, force = false) => {
      const currentTabs = snapshotCurrentTabIntoTabs(tabs);
      const targetTab = currentTabs.find((t) => t.id === targetId);
      const targetIsDirty = targetTab
        ? targetId === activeTabIdRef.current
          ? isDirtyRef.current
          : targetTab.isDirty
        : false;
      if (!force && targetIsDirty) {
        setPendingCloseTabId(targetId);
        return;
      }

      tabFileTargetsRef.current.delete(targetId);
      deltaUndoByTabRef.current.delete(targetId);
      void deleteTabFileHandle(targetId);
      if (currentTabs.length <= 1) {
        const nextNum = dwgCounterRef.current++;
        const filename = `Drawing${nextNum}.dwg`;
        const baseFreshDoc = createBlankDwgDocument(filename);
        const activeBg = resolveModelWorkspaceBg(modelWorkspaceBgRef.current);
        const freshDoc: DrawingDocument = {
          ...baseFreshDoc,
          settings: {
            ...baseFreshDoc.settings,
            backgroundColor: activeBg,
            crosshairColor: isLightWorkspaceColor(activeBg) ? '#0f172a' : '#ffffff',
          },
        };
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
          hasSavedOnce: false,
          lastSaveFormat: 'dwg_2018',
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
      const entitiesChanged = nextRaw.entities !== prev.entities;
      const syncedEntities = entitiesChanged ? syncAssociativeDimensions(nextRaw.entities) : prev.entities;
      const hasActiveConstraints =
        Boolean(nextRaw.geometricConstraints?.some((g) => g.active)) ||
        Boolean(nextRaw.dimensionalConstraints?.some((d) => d.active));
      let next: DrawingDocument = {
        ...nextRaw,
        entities: syncedEntities,
      };
      if (entitiesChanged && hasActiveConstraints) {
        next = applyParametersAndConstraintsToDoc(next);
      }
      docRef.current = next;
      setDoc(next);
      setIsDirty(true);
      if (recordUndo) {
        if (prev.entities.length >= 2000) {
          // Use per-tab compact entity-level delta patches on large drawings
          getActiveDeltaUndo().record(prev, next);
        } else {
          const undoLimit = prev.entities.length > 100000 ? 3 : prev.entities.length > 25000 ? 8 : MAX_UNDO;
          const nextUndo = [...undoStackRef.current.slice(-(undoLimit - 1)), prev];
          undoStackRef.current = nextUndo;
          redoStackRef.current = [];
          setUndoStack(nextUndo);
          setRedoStack([]);
        }
      }
    },
    []
  );

  const getSpaceEntities = useCallback((d: DrawingDocument, activeVpId = activeViewportIdRef.current): CadEntity[] => {
    const lay = d.layouts.find((l) => l.id === d.activeLayoutId) || d.layouts[0];
    if (!lay || lay.isModel || activeVpId) return d.entities;
    return lay.paperEntities || [];
  }, []);

  const updateSpaceEntities = useCallback(
    (updater: (entities: CadEntity[], prevDoc: DrawingDocument) => CadEntity[], recordUndo = true) => {
      updateDocument((prev) => {
        const activeLay = prev.layouts.find((l) => l.id === prev.activeLayoutId) || prev.layouts[0];
        if (!activeLay || activeLay.isModel || activeViewportIdRef.current) {
          return { ...prev, entities: updater(prev.entities, prev) };
        }
        return {
          ...prev,
          layouts: prev.layouts.map((l) =>
            l.id === activeLay.id
              ? { ...l, paperEntities: syncAssociativeDimensions(updater(l.paperEntities || [], prev)) }
              : l
          ),
        };
      }, recordUndo);
    },
    [updateDocument]
  );

  const getEffectiveCamera = useCallback(
    (d: DrawingDocument = docRef.current, baseCam: ViewportCamera = cameraRef.current, vpId: string | null = activeViewportIdRef.current): ViewportCamera => {
      const lay = d.layouts.find((l) => l.id === d.activeLayoutId) || d.layouts[0];
      if (!lay || lay.isModel || !vpId) return baseCam;
      const vp = lay.viewports.find((v) => v.id === vpId);
      if (!vp) return baseCam;
      const { height: sheetH } = getPaperSheetSizeMm(lay);
      return getViewportModelCamera(vp, sheetH, baseCam);
    },
    []
  );

  const computeModelFitCamera = useCallback((d: DrawingDocument, width: number, height: number): ViewportCamera => {
    if (width <= 0 || height <= 0) return { panX: 400, panY: 300, zoom: 0.25 };
    const bbox = getDocumentBBox(d.entities, d.blocks);
    if (!bbox) {
      return { panX: width / 2, panY: height / 2, zoom: 0.25 };
    }
    const w = Math.max(0.01, bbox.maxX - bbox.minX);
    const h = Math.max(0.01, bbox.maxY - bbox.minY);
    const rightHudPad = width < 640 ? 64 : 72;
    const availW = Math.max(120, width - rightHudPad);
    const rawZoom = Math.min((availW * 0.8) / w, (height * 0.82) / h);
    const zoom = Number.isFinite(rawZoom) && rawZoom > 0 ? Math.max(1e-9, Math.min(10000, rawZoom)) : 0.25;
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    return {
      zoom,
      panX: availW / 2 - cx * zoom,
      panY: height / 2 + cy * zoom,
    };
  }, []);

  const cancelCameraAnimation = useCallback((syncReact = false) => {
    const hadAnim = cameraAnimRef.current !== null || cameraAnimRafRef.current !== null;
    if (cameraAnimRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(cameraAnimRafRef.current);
      cameraAnimRafRef.current = null;
    }
    cameraAnimRef.current = null;
    if (hadAnim && syncReact) {
      setCamera({ ...cameraRef.current });
    }
  }, []);

  const stopAnipath = useCallback(() => {
    if (anipathRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(anipathRafRef.current);
      anipathRafRef.current = null;
    }
    anipathStateRef.current = null;
    setAnipathState(null);
  }, []);

  const animateCameraTo = useCallback(
    (targetCam: ViewportCamera, opts?: { durationMs?: number; immediate?: boolean }) => {
      cancelCameraAnimation(false);
      const fromCam = { ...cameraRef.current };
      if (
        opts?.immediate ||
        shouldSkipCameraAnimation(fromCam, targetCam, reducedMotionRef.current) ||
        typeof window === 'undefined' ||
        typeof window.requestAnimationFrame !== 'function'
      ) {
        cameraRef.current = targetCam;
        setCamera(targetCam);
        scheduleCanvasRenderRef.current?.();
        return;
      }

      const rect = containerRef.current?.getBoundingClientRect();
      const vw = rect && rect.width > 0 ? rect.width : 1024;
      const vh = rect && rect.height > 0 ? rect.height : 680;
      const durationMs = Math.max(80, opts?.durationMs ?? 210);
      const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      cameraAnimRef.current = { from: fromCam, to: targetCam, startMs, durationMs };

      const step = (now: number) => {
        const anim = cameraAnimRef.current;
        if (!anim) {
          cameraAnimRafRef.current = null;
          return;
        }
        const rawT = Math.min(1, Math.max(0, (now - anim.startMs) / anim.durationMs));
        const rNow = containerRef.current?.getBoundingClientRect();
        const wNow = rNow && rNow.width > 0 ? rNow.width : vw;
        const hNow = rNow && rNow.height > 0 ? rNow.height : vh;
        const nextCam = interpolateCamera2D(anim.from, anim.to, rawT, wNow, hNow);
        cameraRef.current = nextCam;
        renderNowRef.current?.();

        if (rawT >= 1) {
          cameraAnimRef.current = null;
          cameraAnimRafRef.current = null;
          cameraRef.current = anim.to;
          setCamera(anim.to);
          return;
        }
        cameraAnimRafRef.current = window.requestAnimationFrame(step);
      };

      cameraAnimRafRef.current = window.requestAnimationFrame(step);
    },
    [cancelCameraAnimation]
  );

  const runAnipathLoop = useCallback(() => {
    if (anipathRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(anipathRafRef.current);
      anipathRafRef.current = null;
    }
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;

    const tick = (now: number) => {
      const state = anipathStateRef.current;
      if (!state || !state.active || state.mode !== '2d') {
        anipathRafRef.current = null;
        return;
      }
      if (state.paused) {
        anipathClockRef.current.lastTs = now;
        anipathRafRef.current = null;
        return;
      }
      const views = docRef.current.namedViews || [];
      if (views.length < 2) {
        stopAnipath();
        return;
      }
      const dt = anipathClockRef.current.lastTs > 0 ? Math.min(64, Math.max(0, now - anipathClockRef.current.lastTs)) : 16;
      anipathClockRef.current.lastTs = now;
      anipathClockRef.current.elapsedMs += dt;

      const rect = containerRef.current?.getBoundingClientRect();
      const vw = rect && rect.width > 0 ? rect.width : 1024;
      const vh = rect && rect.height > 0 ? rect.height : 680;
      const sample = sampleAnipathNamedViews(
        views,
        anipathClockRef.current.elapsedMs,
        reducedMotionRef.current ? 450 : 1100,
        vw,
        vh,
        state.loop
      );
      if (!sample) {
        stopAnipath();
        return;
      }

      cameraRef.current = sample.camera;
      renderNowRef.current?.();

      const nextIdx = sample.segmentIndex;
      const nextLabel = views[(nextIdx + (sample.completed ? 0 : 1)) % views.length]?.name || `View ${nextIdx + 1}`;
      if (nextIdx !== state.index || nextLabel !== state.label) {
        setAnipathState((prev) =>
          prev ? { ...prev, index: nextIdx, total: views.length, label: nextLabel } : prev
        );
      }

      if (sample.completed) {
        setCamera(sample.camera);
        anipathRafRef.current = null;
        setAnipathState(null);
        return;
      }

      anipathRafRef.current = window.requestAnimationFrame(tick);
    };

    anipathClockRef.current.lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    anipathRafRef.current = window.requestAnimationFrame(tick);
  }, [stopAnipath]);

  const switchLayout = useCallback(
    (targetLayoutId: string, overrideDoc?: DrawingDocument) => {
      cancelCameraAnimation(false);
      stopAnipath();
      const currentDoc = overrideDoc || docRef.current;
      const targetLayout = currentDoc.layouts.find((l) => l.id === targetLayoutId);
      if (!targetLayout) return;
      const rect = containerRef.current?.getBoundingClientRect();
      const vw = rect && rect.width > 0 ? rect.width : 1024;
      const vh = rect && rect.height > 0 ? rect.height : 680;
      const outgoingId = currentDoc.activeLayoutId;
      const savedCamera = { ...cameraRef.current };

      if (
        outgoingId !== targetLayoutId &&
        typeof window !== 'undefined' &&
        !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        const srcCanvas = canvasRef.current;
        const ghostCanvas = slideGhostCanvasRef.current;
        if (srcCanvas && ghostCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
          ghostCanvas.width = srcCanvas.width;
          ghostCanvas.height = srcCanvas.height;
          const ghostCtx = ghostCanvas.getContext('2d');
          if (ghostCtx) {
            ghostCtx.clearRect(0, 0, ghostCanvas.width, ghostCanvas.height);
            ghostCtx.drawImage(srcCanvas, 0, 0);
            const oldIdx = currentDoc.layouts.findIndex((l) => l.id === outgoingId);
            const newIdx = currentDoc.layouts.findIndex((l) => l.id === targetLayoutId);
            const dir: 1 | -1 = newIdx >= oldIdx ? 1 : -1;
            if (layoutSlideTimerRef.current !== null) {
              window.clearTimeout(layoutSlideTimerRef.current);
            }
            layoutSlideSeqRef.current += 1;
            setLayoutSlideTransition({ key: layoutSlideSeqRef.current, dir });
            layoutSlideTimerRef.current = window.setTimeout(() => {
              setLayoutSlideTransition(null);
              layoutSlideTimerRef.current = null;
            }, 250);
          }
        }
      }

      const nextDoc: DrawingDocument = {
        ...currentDoc,
        activeLayoutId: targetLayoutId,
        layouts: currentDoc.layouts.map((l) =>
          l.id === outgoingId && !overrideDoc ? { ...l, camera: savedCamera } : l
        ),
      };

      const restoredCamera =
        targetLayout.camera ||
        (targetLayout.isModel
          ? computeModelFitCamera(nextDoc, vw, vh)
          : getPaperSheetFitCamera(targetLayout, vw, vh));

      vpMaxRestoreRef.current = null;
      maximizedViewportIdRef.current = null;
      setMaximizedViewportId(null);

      docRef.current = nextDoc;
      cameraRef.current = restoredCamera;
      activeViewportIdRef.current = null;
      selectedViewportIdRef.current = null;
      hoveredIdRef.current = null;
      overlapCountRef.current = 0;
      snapResultRef.current = null;
      hotGripRef.current = null;
      hotViewportGripRef.current = null;
      selectionBoxRef.current = null;
      selectionLassoRef.current = null;
      selectionCycleHoverIdRef.current = null;
      selectionBoxDraggingRef.current = false;
      selectionBoxIgnoreNextMouseUpRef.current = false;
      setSelectionCycleMenu(null);
      setIsTwoClickBoxSelecting(false);

      setDoc(nextDoc);
      setCamera(restoredCamera);
      setActiveViewportId(null);
      setSelectedViewportId(null);
      setSelectedIds(new Set());
      if (!targetLayout.isModel) {
        setRibbonTab((prev) => (prev === 'Layout' || prev === 'Layout Tools' ? prev : 'Layout'));
      } else {
        setRibbonTab((prev) => (prev === 'Layout' || prev === 'Layout Tools' ? 'Home' : prev));
      }
    },
    [computeModelFitCamera]
  );

  useLayoutEffect(() => {
    const cvs = canvasRef.current;
    const ghost = slideGhostCanvasRef.current;
    if (!cvs) return;
    cvs.classList.remove('cad-layout-slide-in-right', 'cad-layout-slide-in-left');
    if (ghost) {
      ghost.classList.remove('cad-layout-slide-out-left', 'cad-layout-slide-out-right');
    }
    if (!layoutSlideTransition) return;
    void cvs.offsetWidth;
    cvs.classList.add(
      layoutSlideTransition.dir > 0 ? 'cad-layout-slide-in-right' : 'cad-layout-slide-in-left'
    );
    if (ghost) {
      void ghost.offsetWidth;
      ghost.classList.add(
        layoutSlideTransition.dir > 0 ? 'cad-layout-slide-out-left' : 'cad-layout-slide-out-right'
      );
    }
  }, [layoutSlideTransition]);

  useLayoutEffect(() => {
    const btn = layoutTabBtnRefs.current[doc.activeLayoutId];
    const strip = layoutTabsScrollRef.current;
    if (!btn || !strip) {
      setLayoutTabIndicator(null);
      return;
    }
    setLayoutTabIndicator({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
    });
    if (typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [doc.activeLayoutId, doc.layouts, editingLayoutId, showLayoutTabs, cleanScreen, windowWidth]);

  useEffect(() => {
    return () => {
      if (layoutSlideTimerRef.current !== null) {
        window.clearTimeout(layoutSlideTimerRef.current);
      }
      cancelCameraAnimation(false);
      stopAnipath();
    };
  }, [cancelCameraAnimation, stopAnipath]);

  const exitMaximizedViewport = useCallback(
    (restorePaperCamera = true) => {
      const saved = vpMaxRestoreRef.current;
      vpMaxRestoreRef.current = null;
      maximizedViewportIdRef.current = null;
      setMaximizedViewportId(null);
      if (saved && restorePaperCamera && docRef.current.activeLayoutId === saved.layoutId) {
        if (saved.prevActiveVpId === null) {
          activeViewportIdRef.current = null;
          setActiveViewportId(null);
        } else {
          activeViewportIdRef.current = saved.prevActiveVpId;
          setActiveViewportId(saved.prevActiveVpId);
        }
        animateCameraTo(saved.camera, { durationMs: 210 });
      }
    },
    [animateCameraTo]
  );

  const maximizeViewportById = useCallback(
    (explicitVpId?: string) => {
      const curDoc = docRef.current;
      const lay = curDoc.layouts.find((l) => l.id === curDoc.activeLayoutId);
      if (!lay || lay.isModel || lay.viewports.length === 0) {
        appendLog('VPMAX: Switch to a Paper Space layout with a viewport first.', 'error');
        return;
      }
      const targetId =
        explicitVpId ||
        activeViewportIdRef.current ||
        selectedViewportIdRef.current ||
        lay.viewports[0]?.id;
      const vp = lay.viewports.find((v) => v.id === targetId);
      if (!vp) return;

      if (maximizedViewportIdRef.current === vp.id && !explicitVpId) {
        exitMaximizedViewport(true);
        appendLog(`VPMIN: Restored viewport "${vp.name || 'Viewport'}".`, 'info');
        return;
      }

      const container = containerRef.current;
      const rect = container?.getBoundingClientRect();
      const vw = rect && rect.width > 0 ? rect.width : 1024;
      const vh = rect && rect.height > 0 ? rect.height : 680;
      const { height: sheetH } = getPaperSheetSizeMm(lay);

      if (!vpMaxRestoreRef.current) {
        vpMaxRestoreRef.current = {
          layoutId: lay.id,
          camera: { ...cameraRef.current },
          prevActiveVpId: activeViewportIdRef.current,
        };
      }

      const zoom = Math.max(0.05, Math.min((vw * 0.94) / Math.max(10, vp.width), (vh * 0.92) / Math.max(10, vp.height)));
      const cxPaper = vp.x + vp.width / 2;
      const cyPaper = sheetH - (vp.y + vp.height / 2);
      const nextCam: ViewportCamera = {
        zoom,
        panX: vw / 2 - cxPaper * zoom,
        panY: vh / 2 + cyPaper * zoom,
      };
      activeViewportIdRef.current = vp.id;
      selectedViewportIdRef.current = null;
      setActiveViewportId(vp.id);
      setSelectedViewportId(null);
      setSelectedIds(new Set());
      maximizedViewportIdRef.current = vp.id;
      setMaximizedViewportId(vp.id);
      animateCameraTo(nextCam, { durationMs: 210 });
      appendLog(`VPMAX: Maximized viewport "${vp.name || 'Viewport'}" (click VPMIN or run PSPACE to restore).`, 'info');
    },
    [animateCameraTo, appendLog, exitMaximizedViewport]
  );

  const createNewPaperLayout = useCallback(() => {
    const currentDoc = docRef.current;
    const usedNames = new Set(currentDoc.layouts.map((l) => l.name.toLowerCase()));
    let num = currentDoc.layouts.filter((l) => !l.isModel).length + 1;
    while (usedNames.has(`layout${num}`)) num++;
    const layName = `Layout${num}`;
    const bbox = getDocumentBBox(currentDoc.entities, currentDoc.blocks);
    const modelCenter = bbox
      ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }
      : { x: 0, y: 0 };
    const vpW = 390;
    const vpH = 277;
    const modelScale = bbox
      ? Math.max(
          1e-5,
          Math.min(
            (vpW * 0.86) / Math.max(1, bbox.maxX - bbox.minX),
            (vpH * 0.86) / Math.max(1, bbox.maxY - bbox.minY)
          )
        )
      : 0.02;
    const newLayout: LayoutTab = {
      id: createId('lay'),
      name: layName,
      isModel: false,
      paperSize: 'A3',
      orientation: 'landscape',
      pageSetup: {
        paperSize: 'A3',
        orientation: 'landscape',
        plotArea: 'layout',
        scaleMode: 'fit',
        customScale: 1,
        colorMode: 'color',
        useLineweights: true,
        margins: { left: 20, top: 10, right: 10, bottom: 10 },
      },
      titleBlock: {
        projectTitle: currentDoc.metadata.filename,
        drawingTitle: layName,
        drawingNo: `A-10${num}`,
        revision: 'A',
        scaleLabel: 'AS SHOWN',
        drawnBy: 'CAD MASTER',
        checkedBy: '',
        date: new Date().toISOString().slice(0, 10),
      },
      showTitleBlock: false,
      paperEntities: [],
      viewports: [
        {
          id: createId('vp'),
          name: 'Viewport 1',
          x: 20,
          y: 10,
          width: vpW,
          height: vpH,
          modelCenter,
          modelScale,
          locked: false,
          showBorder: true,
        },
      ],
    };
    const nextDoc: DrawingDocument = {
      ...currentDoc,
      layouts: [...currentDoc.layouts, newLayout],
    };
    docRef.current = nextDoc;
    setIsDirty(true);
    switchLayout(newLayout.id, nextDoc);
    appendLog(`Created Paper Space layout "${layName}".`, 'info');
  }, [appendLog, switchLayout]);

  const handleLayoutRibbonAction = useCallback(
    (action: LayoutRibbonAction) => {
      const ensurePaperLayout = (): LayoutTab | null => {
        const cur = docRef.current;
        const curLay = cur.layouts.find((l) => l.id === cur.activeLayoutId) || cur.layouts[0];
        if (curLay && !curLay.isModel) return curLay;
        const firstPaper = cur.layouts.find((l) => !l.isModel);
        if (firstPaper) {
          switchLayout(firstPaper.id);
          return firstPaper;
        }
        createNewPaperLayout();
        return docRef.current.layouts.find((l) => !l.isModel) || null;
      };

      if (action.type === 'new_layout') {
        createNewPaperLayout();
        return;
      }
      if (action.type === 'page_setup') {
        setActiveModal('pagesetup');
        return;
      }
      if (action.type === 'insert_view') {
        setActiveModal('multi_viewport');
        return;
      }

      const lay = ensurePaperLayout();
      if (!lay) return;

      const exitActiveVpToPaper = () => {
        if (activeViewportIdRef.current) {
          activeViewportIdRef.current = null;
          setActiveViewportId(null);
        }
      };

      const targetVpId = selectedViewportIdRef.current || activeViewportIdRef.current || lay.viewports[0]?.id || null;
      const targetVp = targetVpId ? lay.viewports.find((v) => v.id === targetVpId) || null : null;

      if (action.type === 'clip_viewport') {
        if (!targetVp) {
          appendLog('VPCLIP: No layout viewport on this sheet. Use Insert View or Rectangular first.', 'error');
          return;
        }
        const dims = PAPER_DIMENSIONS_MM[lay.paperSize] || PAPER_DIMENSIONS_MM.A3;
        const sheetH = lay.orientation === 'landscape' ? dims.width : dims.height;
        const shape = action.shape || (targetVp.clipPolygon ? 'clear' : 'octagonal');
        const clipPolygon = buildViewportClipPolygon(targetVp, sheetH, shape);
        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id
                ? {
                    ...l,
                    viewports: l.viewports.map((v) =>
                      v.id === targetVp.id ? { ...v, clipPolygon } : v
                    ),
                  }
                : l
            ),
          }),
          true
        );
        appendLog(
          shape === 'clear'
            ? `VPCLIP: Cleared clipping boundary on "${targetVp.name}".`
            : `VPCLIP: Applied ${shape} clip boundary to "${targetVp.name}".`,
          'info'
        );
        return;
      }

      if (action.type === 'lock_viewport') {
        if (lay.viewports.length === 0) {
          appendLog('VPLOCK: No viewports on active layout.', 'error');
          return;
        }
        if (action.mode === 'lock_all' || action.mode === 'unlock_all') {
          const locked = action.mode === 'lock_all';
          updateDocument(
            (prev) => ({
              ...prev,
              layouts: prev.layouts.map((l) =>
                l.id === lay.id
                  ? { ...l, viewports: l.viewports.map((v) => ({ ...v, locked })) }
                  : l
              ),
            }),
            true
          );
          appendLog(`VPLOCK: ${locked ? 'Locked' : 'Unlocked'} all viewports on "${lay.name}".`, 'info');
          return;
        }
        if (!targetVp) return;
        const nextLocked = !targetVp.locked;
        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id
                ? {
                    ...l,
                    viewports: l.viewports.map((v) =>
                      v.id === targetVp.id ? { ...v, locked: nextLocked } : v
                    ),
                  }
                : l
            ),
          }),
          true
        );
        appendLog(`VPLOCK: "${targetVp.name}" ${nextLocked ? 'locked' : 'unlocked'}.`, 'info');
        return;
      }

      if (action.type === 'create_view') {
        exitActiveVpToPaper();
        const newVp = buildCreatedLayoutViewport(action.kind, lay, docRef.current);
        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id ? { ...l, viewports: [...l.viewports, newVp] } : l
            ),
          }),
          true
        );
        selectedViewportIdRef.current = newVp.id;
        setSelectedViewportId(newVp.id);
        setSelectedIds(new Set());
        appendLog(`Created ${newVp.name} viewport on "${lay.name}".`, 'info');
        return;
      }

      if (action.type === 'edit_view') {
        if (activeViewportIdRef.current) {
          activeViewportIdRef.current = null;
          setActiveViewportId(null);
          setSelectedIds(new Set());
          appendLog('Returned to Paper Space.', 'info');
          return;
        }
        if (!targetVp) {
          appendLog('Select or create a viewport first to edit inside Model Space.', 'error');
          return;
        }
        activeViewportIdRef.current = targetVp.id;
        selectedViewportIdRef.current = null;
        setActiveViewportId(targetVp.id);
        setSelectedViewportId(null);
        setSelectedIds(new Set());
        appendLog(`Editing inside viewport "${targetVp.name}".`, 'info');
        return;
      }

      if (action.type === 'toggle_auto_update') {
        const nextAuto = !(lay.autoUpdateViews ?? true);
        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id ? { ...l, autoUpdateViews: nextAuto } : l
            ),
          }),
          false
        );
        appendLog(`Layout Auto Update Views: ${nextAuto ? 'ON' : 'OFF'}.`, 'info');
        return;
      }

      if (action.type === 'update_views') {
        const curDoc = docRef.current;
        const bbox = getDocumentBBox(curDoc.entities, curDoc.blocks);
        if (bbox && lay.viewports.length > 0) {
          const cx = (bbox.minX + bbox.maxX) / 2;
          const cy = (bbox.minY + bbox.maxY) / 2;
          updateDocument(
            (prev) => ({
              ...prev,
              layouts: prev.layouts.map((l) =>
                l.id === lay.id
                  ? {
                      ...l,
                      viewports: l.viewports.map((v) =>
                        v.locked ? v : { ...v, modelCenter: { x: cx, y: cy } }
                      ),
                    }
                  : l
              ),
            }),
            true
          );
        }
        appendLog(`VIEWUPDATE: Synchronized ${lay.viewports.length} view(s) on "${lay.name}".`, 'info');
        return;
      }

      if (action.type === 'set_map_mode') {
        if (!targetVp) {
          appendLog('No viewport found on active layout for Map Display.', 'error');
          return;
        }
        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id
                ? {
                    ...l,
                    viewports: l.viewports.map((v) =>
                      v.id === targetVp.id
                        ? { ...v, mapMode: action.mode === 'off' ? undefined : action.mode }
                        : v
                    ),
                  }
                : l
            ),
          }),
          true
        );
        appendLog(`Map Viewport underlay (${targetVp.name}): ${action.mode.toUpperCase()}.`, 'info');
        return;
      }

      if (action.type === 'toggle_coord_grid') {
        if (!targetVp) {
          appendLog('No viewport found on active layout for Reference System grid.', 'error');
          return;
        }
        const nextGrid = !targetVp.showCoordGrid;
        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id
                ? {
                    ...l,
                    viewports: l.viewports.map((v) =>
                      v.id === targetVp.id
                        ? { ...v, showCoordGrid: nextGrid, crsCode: v.crsCode || 'WGS 84 / UTM' }
                        : v
                    ),
                  }
                : l
            ),
          }),
          true
        );
        appendLog(`Viewport Reference Grid (${targetVp.name}): ${nextGrid ? 'ON' : 'OFF'}.`, 'info');
        return;
      }

      if (action.type === 'set_layout_standard') {
        const match = action.standard.match(/(\d+)/);
        const ratio = match ? Math.max(1, Number(match[1])) : 50;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              annoScale: `1:${ratio}`,
              annoScaleRatio: ratio,
            },
            layouts: prev.layouts.map((l) =>
              l.id === lay.id ? { ...l, standardScaleLabel: action.standard } : l
            ),
          }),
          false
        );
        appendLog(`Layout drafting standard set to "${action.standard}".`, 'info');
        return;
      }

      if (
        action.type === 'insert_north_arrow' ||
        action.type === 'insert_scale_bar' ||
        action.type === 'insert_legend'
      ) {
        exitActiveVpToPaper();
        const curDoc = docRef.current;
        const dims = PAPER_DIMENSIONS_MM[lay.paperSize] || PAPER_DIMENSIONS_MM.A3;
        const sheetW = lay.orientation === 'landscape' ? dims.height : dims.width;
        const sheetH = lay.orientation === 'landscape' ? dims.width : dims.height;
        const existingCount = (lay.paperEntities || []).length;
        const layerId = curDoc.activeLayerId || curDoc.layers[0]?.id || '0';

        let added: CadEntity[] = [];
        let label = '';
        if (action.type === 'insert_north_arrow') {
          const origin = {
            x: Math.max(24, sheetW - 32 - (existingCount % 3) * 24),
            y: Math.max(30, sheetH - 34),
          };
          added = buildNorthArrowEntities(origin, action.style, layerId);
          label = `North Arrow (${action.style})`;
        } else if (action.type === 'insert_scale_bar') {
          const origin = {
            x: 24,
            y: Math.min(sheetH - 30, 22 + (existingCount % 3) * 18),
          };
          const vpScale = targetVp?.modelScale || 0.02;
          const unitName = curDoc.settings.units || 'mm';
          added = buildScaleBarEntities(origin, vpScale, action.style, unitName, layerId);
          label = `Graphic Scale Bar (${action.style})`;
        } else {
          const origin = {
            x: 22,
            y: Math.max(44, sheetH - 36 - (existingCount % 2) * 38),
          };
          added = [buildLegendTableEntity(origin, action.mode, curDoc, layerId)];
          label = `Legend Table (${action.mode})`;
        }

        updateDocument(
          (prev) => ({
            ...prev,
            layouts: prev.layouts.map((l) =>
              l.id === lay.id
                ? { ...l, paperEntities: [...(l.paperEntities || []), ...added] }
                : l
            ),
          }),
          true
        );
        setSelectedViewportId(null);
        selectedViewportIdRef.current = null;
        setSelectedIds(new Set(added.map((e) => e.id)));
        appendLog(`Inserted ${label} onto "${lay.name}".`, 'info');
      }
    },
    [appendLog, createNewPaperLayout, switchLayout, updateDocument]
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
    const cur = docRef.current;
    const lay = cur.layouts.find((l) => l.id === cur.activeLayoutId);
    const activeVpId = lay && !lay.isModel ? activeViewportIdRef.current : null;

    if (activeVpId && lay) {
      const vp = lay.viewports.find((v) => v.id === activeVpId);
      appendLog(`Layout viewport "${vp?.name || 'Viewport'}" always uses White (#FFFFFF) background with object colors.`, 'info');
      return;
    }

    if (lay && !lay.isModel) {
      const PAPER_THEMES = [
        { sheet: '#ffffff', backdrop: '#2b303a', label: 'Classic White Sheet' },
        { sheet: '#1a202c', backdrop: '#11151d', label: 'Dark CAD Sheet' },
        { sheet: '#f8fafc', backdrop: '#cbd5e1', label: 'Light Drafting Table' },
      ];
      const curSheet = (cur.settings.paperSheetColor || '#ffffff').toLowerCase();
      const idx = PAPER_THEMES.findIndex((t) => t.sheet.toLowerCase() === curSheet);
      const picked = PAPER_THEMES[(idx + 1) % PAPER_THEMES.length];
      updateDocument(
        (prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            paperSheetColor: picked.sheet,
            paperBackgroundColor: picked.backdrop,
          },
        }),
        false
      );
      appendLog(`Layout sheet appearance switched to ${picked.label}.`, 'info');
      return;
    }

    const currentBg = (cur.settings.backgroundColor || DEFAULT_MODEL_WORKSPACE_BG).toLowerCase();
    const curIdx = FASTVIEW_BG_CYCLE.findIndex((c) => c.toLowerCase() === currentBg);
    const nextBg = FASTVIEW_BG_CYCLE[(curIdx + 1) % FASTVIEW_BG_CYCLE.length];
    handleChangeModelWorkspaceBg(nextBg);
    const label = nextBg === '#f8fafc' ? 'White Paper' : nextBg === '#1e2430' ? 'Midnight Slate' : 'AutoCAD Black';
    appendLog(`Canvas background switched to ${label} (${nextBg}).`, 'info');
  }, [appendLog, handleChangeModelWorkspaceBg, updateDocument]);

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
    const curr = docRef.current;
    if (curr.entities.length >= 2000) {
      const patched = getActiveDeltaUndo().undo(curr);
      if (patched) {
        docRef.current = patched;
        setDoc(patched);
        setSelectedIds(new Set());
        appendLog('Undo completed (delta).', 'command');
        return;
      }
    }
    const stack = undoStackRef.current;
    if (stack.length === 0) {
      appendLog('Nothing to undo.', 'info');
      return;
    }
    const prev = stack[stack.length - 1];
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
  }, [appendLog, getActiveDeltaUndo]);

  const handleRedo = useCallback(() => {
    const curr = docRef.current;
    if (curr.entities.length >= 2000) {
      const patched = getActiveDeltaUndo().redo(curr);
      if (patched) {
        docRef.current = patched;
        setDoc(patched);
        setSelectedIds(new Set());
        appendLog('Redo completed (delta).', 'command');
        return;
      }
    }
    const stack = redoStackRef.current;
    if (stack.length === 0) {
      appendLog('Nothing to redo.', 'info');
      return;
    }
    const next = stack[stack.length - 1];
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
  }, [appendLog, getActiveDeltaUndo]);

  const handleJumpHistory = useCallback(
    (direction: 'undo' | 'redo', steps: number) => {
      if (steps <= 0) return;
      const curr = docRef.current;
      if (curr.entities.length >= 2000) {
        const jumped = getActiveDeltaUndo().jump(curr, direction, steps);
        if (jumped) {
          docRef.current = jumped.doc;
          setDoc(jumped.doc);
          setSelectedIds(new Set());
          appendLog(
            `Jumped ${direction === 'undo' ? 'back' : 'forward'} ${jumped.jumpedSteps} step(s) in delta history.`,
            'command'
          );
          return;
        }
      }
      const res = jumpSnapshotHistory(curr, undoStackRef.current, redoStackRef.current, direction, steps);
      if (!res) return;
      undoStackRef.current = res.nextUndo;
      redoStackRef.current = res.nextRedo;
      docRef.current = res.targetDoc;
      setUndoStack(res.nextUndo);
      setRedoStack(res.nextRedo);
      setDoc(res.targetDoc);
      setSelectedIds(new Set());
      appendLog(
        `Jumped ${direction === 'undo' ? 'back' : 'forward'} ${res.jumpedSteps} step(s) in history.`,
        'command'
      );
    },
    [appendLog, getActiveDeltaUndo]
  );

  const zoomExtents = useCallback(
    (targetDoc?: DrawingDocument, immediate = false) => {
      const container = containerRef.current;
      if (!container) return;
      const d = targetDoc || docRef.current;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const lay = d.layouts.find((l) => l.id === d.activeLayoutId) || d.layouts[0];
      if (lay && !lay.isModel) {
        const vpId = activeViewportIdRef.current;
        if (vpId) {
          const vp = lay.viewports.find((v) => v.id === vpId);
          if (vp && !vp.locked) {
            const bbox = getDocumentBBox(d.entities, d.blocks);
            if (bbox) {
              const mc = { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 };
              const ms = Math.max(
                1e-6,
                Math.min(
                  (vp.width * 0.86) / Math.max(1, bbox.maxX - bbox.minX),
                  (vp.height * 0.86) / Math.max(1, bbox.maxY - bbox.minY)
                )
              );
              updateDocument(
                (prev) => ({
                  ...prev,
                  layouts: prev.layouts.map((l) =>
                    l.id === lay.id
                      ? {
                          ...l,
                          viewports: l.viewports.map((item) =>
                            item.id === vp.id ? { ...item, modelCenter: mc, modelScale: ms } : item
                          ),
                        }
                      : l
                  ),
                }),
                true
              );
              return;
            }
          }
        }
        const sheetCam = getPaperSheetFitCamera(lay, rect.width, rect.height);
        animateCameraTo(sheetCam, { immediate: immediate || Boolean(targetDoc), durationMs: 220 });
        return;
      }

      const nextCam = computeModelFitCamera(d, rect.width, rect.height);
      if (!targetDoc) recordCameraHistory(cameraRef.current);
      animateCameraTo(nextCam, { immediate: immediate || Boolean(targetDoc), durationMs: 220 });
    },
    [animateCameraTo, computeModelFitCamera, recordCameraHistory, updateDocument]
  );

  // Fit initial Building Plan cleanly on mount
  useEffect(() => {
    const id = window.setTimeout(() => zoomExtents(undefined, true), 60);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateCoordDom = useCallback((worldPt: Point2D, settings: DrawingDocument['settings']) => {
    const el = coordReadoutRef.current;
    if (!el) return;
    const fmtOpts = { ...settings, includeUnitSuffix: false };
    el.textContent = `${formatLinearValue(worldPt.x, fmtOpts)}, ${formatLinearValue(worldPt.y, fmtOpts)}, 0`;
  }, []);

  const scheduleCameraStateSync = useCallback(() => {
    if (cameraSyncTimerRef.current !== null) {
      window.clearTimeout(cameraSyncTimerRef.current);
    }
    cameraSyncTimerRef.current = window.setTimeout(() => {
      cameraSyncTimerRef.current = null;
      setCamera({ ...cameraRef.current });
      setDoc(docRef.current);
    }, 110);
  }, []);

  const renderNow = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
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

    const currentDoc = docRef.current;
    const currentCam = cameraRef.current;
    const cmd = activeCommandRef.current;
    const vpId = activeViewportIdRef.current;
    const effCam = getEffectiveCamera(currentDoc, currentCam, vpId);
    const layerMap = new Map(currentDoc.layers.map((l) => [l.id, l]));
    const hiddenIds = isolatedHiddenIdsRef.current;
    let spaceEnts: CadEntity[];
    let visEnts: CadEntity[];
    let spaceHasLinearDim: boolean;
    if (
      cachedVisDocRef.current === currentDoc &&
      cachedVisVpIdRef.current === vpId &&
      cachedVisHiddenRef.current === hiddenIds
    ) {
      spaceEnts = getSpaceEntities(currentDoc, vpId);
      visEnts = visibleEntitiesRef.current;
      spaceHasLinearDim = hasLinearOrAlignedDimRef.current;
    } else {
      spaceEnts = getSpaceEntities(currentDoc, vpId);
      visEnts = spaceEnts.filter((e) => {
        if (hiddenIds.has(e.id)) return false;
        const l = layerMap.get(e.layerId);
        return !l || (l.visible && !l.frozen);
      });
      spaceHasLinearDim = spaceEnts.some(
        (e) => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned')
      );
      cachedVisDocRef.current = currentDoc;
      cachedVisVpIdRef.current = vpId;
      cachedVisHiddenRef.current = hiddenIds;
      visibleEntitiesRef.current = visEnts;
      hasLinearOrAlignedDimRef.current = spaceHasLinearDim;
    }
    const baseProps = {
      layerId: currentDoc.activeLayerId,
      color: 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1 as const,
      transparency: 0 as const,
    };
    const { previewEntities, previewHighlightIds } = computePreviewData(
      cmd,
      snapResultRef.current,
      cursorWorldRef.current,
      currentDoc,
      visEnts,
      effCam.zoom,
      baseProps,
      (lid) => Boolean(layerMap.get(lid)?.locked),
      spaceEnts,
      shiftKeyPressedRef.current,
      leaderDraftOptsRef.current,
      { entities: clipboardRef.current, basePoint: clipboardBasePointRef.current },
      selectionTypeFilterRef.current
    );
    const spec = getCommandCursorSpec(cmd?.id ?? null, cmd?.step ?? 0, cmd?.points.length ?? 0, Boolean(cmd?.dimSelectObj));
    const hasLinearOrAlignedDim = Boolean(lastLinearDimRef.current) || spaceHasLinearDim;
    const isBoxSelectActive = Boolean(selectionBoxRef.current || selectionLassoRef.current) && (!cmd || isSelectionPhase(cmd));
    const mergedHighlightIds = new Set<string>(previewHighlightIds);
    const previewAllowed = isSelectionPreviewAllowed(currentDoc, cmd);
    const cmdSubtractActive = Boolean(cmd?.selectRemoveMode);
    if (previewAllowed && (!cmd || isSelectionPhase(cmd))) {
      const activeBox = selectionBoxRef.current;
      const activeLasso = selectionLassoRef.current;
      if (activeBox) {
        const movedPx = Math.hypot(
          activeBox.currentScreen.x - activeBox.startScreen.x,
          activeBox.currentScreen.y - activeBox.startScreen.y
        );
        if (movedPx >= 4) {
          const w1 = screenToWorld(activeBox.startScreen, effCam);
          const w2 = screenToWorld(activeBox.currentScreen, effCam);
          const worldBox: BBox = {
            minX: Math.min(w1.x, w2.x),
            minY: Math.min(w1.y, w2.y),
            maxX: Math.max(w1.x, w2.x),
            maxY: Math.max(w1.y, w2.y),
          };
          const isCrossing =
            activeBox.forceCrossing !== undefined
              ? activeBox.forceCrossing
              : activeBox.currentScreen.x < activeBox.startScreen.x;
          const selectable = filterSelectableEntities(visEnts, selectionTypeFilterRef.current);
          for (const ent of selectEntitiesInBox(selectable, worldBox, isCrossing, currentDoc.blocks)) {
            mergedHighlightIds.add(ent.id);
          }
        }
      } else if (activeLasso && activeLasso.pointsScreen.length >= 3) {
        const worldPoly = activeLasso.pointsScreen.map((p) => screenToWorld(p, effCam));
        const selectable = filterSelectableEntities(visEnts, selectionTypeFilterRef.current);
        for (const ent of selectEntitiesInPolygon(selectable, worldPoly, activeLasso.isCrossing, currentDoc.blocks)) {
          mergedHighlightIds.add(ent.id);
        }
      }
    }
    const selectionPolygonState =
      cmd &&
      ((cmd.id === 'WPOLYGON' || cmd.id === 'CPOLYGON') ||
        (isSelectionPhase(cmd) && (cmd.subSelectMode === 'wpolygon' || cmd.subSelectMode === 'cpolygon'))) &&
      cmd.points.length >= 1
        ? {
            pointsWorld: cmd.points,
            cursorWorld: snapResultRef.current ? snapResultRef.current.point : cursorWorldRef.current,
            isCrossing: cmd.id === 'CPOLYGON' || cmd.subSelectMode === 'cpolygon',
            subtract: cmdSubtractActive,
          }
        : null;
    const hudPrompt = getCommandStepPrompt(
      cmd
        ? {
            id: cmd.id,
            step: cmd.step,
            pointsCount: cmd.points.length,
            selectedCount: cmd.selectedIdsAtStart.length,
            targetCount: cmd.targetEntityIds.length,
            numericParam: cmd.numericParam,
            numericParam2: cmd.numericParam2,
            textParam: cmd.selectRemoveMode ? 'remove' : cmd.textParam,
            multiple: cmd.multiple,
            copyMode: cmd.copyMode,
            eraseSource: cmd.eraseSource,
            throughMode: cmd.throughMode,
            breakTwoPoint: cmd.breakTwoPoint,
            lengthenMode: cmd.lengthenMode,
            dimSelectObj: cmd.dimSelectObj,
            rectDimMode: cmd.rectDimMode,
          }
        : null,
      isBoxSelectActive,
      hasLinearOrAlignedDim
    );

    const activeHoverId = selectionCycleHoverIdRef.current || hoveredIdRef.current;
    const cmdEditingLeaderId =
      cmd?.id === 'ADD_LEADER' && cmd.targetEntityIds[0] ? cmd.targetEntityIds[0] : null;
    const editingLeaderId = leaderEditorEntityIdRef.current || cmdEditingLeaderId || null;

    let targetLeaderId: string | null = null;
    let targetArmIdx = -1;
    let targetHoverMode: 'hover' | 'select' | 'add' | 'remove' | 'edit' = 'hover';

    if (hotGripRef.current) {
      const gripEnt = visEnts.find((e) => e.id === hotGripRef.current!.entityId);
      if (gripEnt?.type === 'leader') {
        targetLeaderId = gripEnt.id;
        targetArmIdx = getLeaderArmIndexForGrip(gripEnt, hotGripRef.current.gripIndex);
        targetHoverMode = 'select';
      }
    }
    if (!targetLeaderId && activeHoverId) {
      const hovEnt = visEnts.find((e) => e.id === activeHoverId);
      if (hovEnt?.type === 'leader') {
        targetLeaderId = hovEnt.id;
        const armMatch = findClosestLeaderArm(hovEnt, cursorWorldRef.current, currentDoc);
        const armTol = Math.max(16 / Math.max(1e-5, effCam.zoom), hovEnt.textHeight * 0.22);
        targetArmIdx = armMatch && armMatch.distance <= armTol ? armMatch.armIndex : -1;
        targetHoverMode =
          cmd?.id === 'REMOVE_LEADER'
            ? 'remove'
            : cmd?.id === 'ADD_LEADER'
              ? 'add'
              : editingLeaderId === hovEnt.id
                ? 'edit'
                : selectedIdsRef.current.has(hovEnt.id)
                  ? 'select'
                  : 'hover';
      }
    }
    if (!targetLeaderId && editingLeaderId) {
      targetLeaderId = editingLeaderId;
      targetArmIdx = -1;
      targetHoverMode = cmd?.id === 'ADD_LEADER' ? 'add' : 'edit';
    }

    const animNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const animState = leaderHoverAnimRef.current;
    const dtMs = animState.lastTs > 0 ? Math.min(64, Math.max(0, animNow - animState.lastTs)) : 16;
    animState.lastTs = animNow;
    const isReducedMotion = reducedMotionRef.current;

    if (targetLeaderId) {
      if (animState.entityId !== targetLeaderId || animState.armIndex !== targetArmIdx) {
        animState.progress =
          animState.entityId === targetLeaderId ? Math.max(0.28, animState.progress * 0.72) : 0.12;
        animState.entityId = targetLeaderId;
        animState.armIndex = targetArmIdx;
      }
      animState.mode = targetHoverMode;
      animState.progress = isReducedMotion ? 1 : Math.min(1, animState.progress + dtMs / 150);
    } else if (animState.progress > 0) {
      animState.progress = isReducedMotion ? 0 : Math.max(0, animState.progress - dtMs / 140);
      if (animState.progress <= 0.005) {
        animState.progress = 0;
        animState.entityId = '';
        animState.armIndex = -1;
      }
    }

    const hoveredLeaderArmPayload =
      animState.entityId && animState.progress > 0.01
        ? {
            entityId: animState.entityId,
            armIndex: animState.armIndex,
            progress: animState.progress,
            mode: animState.mode,
          }
        : null;

    const renderedBox = selectionBoxRef.current
      ? {
          startScreen: selectionBoxRef.current.startScreen,
          currentScreen:
            selectionBoxRef.current.forceCrossing !== undefined
              ? {
                  ...selectionBoxRef.current.currentScreen,
                  x: selectionBoxRef.current.forceCrossing
                    ? Math.min(selectionBoxRef.current.startScreen.x - 1, selectionBoxRef.current.currentScreen.x)
                    : Math.max(selectionBoxRef.current.startScreen.x + 1, selectionBoxRef.current.currentScreen.x),
                }
              : selectionBoxRef.current.currentScreen,
          subtract: selectionBoxRef.current.subtract ?? cmdSubtractActive,
        }
      : null;

    renderCadViewport(ctx, rect.width, rect.height, dpr, currentDoc, currentCam, {
      selectedIds: selectedIdsRef.current,
      hoveredId: previewAllowed ? activeHoverId : null,
      highlightIds: mergedHighlightIds,
      hiddenEntityIds: hiddenIds,
      subtractMode: Boolean(renderedBox?.subtract || selectionLassoRef.current?.subtract || cmdSubtractActive),
      cursorWorld: cursorWorldRef.current,
      cursorScreen: cursorScreenRef.current,
      snapResult: snapResultRef.current,
      selectionBox: renderedBox,
      selectionLasso: selectionLassoRef.current,
      selectionPolygon: selectionPolygonState,
      overlapCount: overlapCountRef.current,
      previewEntities,
      activePrompt:
        gripDragRef.current?.active || viewportGripDragRef.current?.active
          ? 'Specify new vertex position (Click to place, Esc to cancel)'
          : hudPrompt.hudInstruction || undefined,
      basePoint: cmd && cmd.points.length > 0 ? cmd.points[cmd.points.length - 1] : null,
      hotGrip: hotGripRef.current,
      activeGripOrigin: gripDragRef.current?.active ? gripDragRef.current.originWorld : null,
      activeGripTarget: gripDragRef.current?.active ? gripDragRef.current.targetWorld : null,
      showCrosshair:
        spec.mode === 'pan' && resolvedPlatform !== 'phone' && !touchCrosshairMode
          ? false
          : resolvedPlatform !== 'phone' || touchCrosshairMode || Boolean(touchAnchorScreenRef.current),
      touchAnchorScreen: touchAnchorScreenRef.current,
      touchCrosshairMode,
      searchHighlightWorld,
      searchPingActive: Boolean(searchHighlightWorld) && searchPingUntilRef.current > animNow,
      cursorMode: spec.mode,
      activeCommandId: cmd?.id ?? null,
      activeViewportId: vpId,
      selectedViewportId: selectedViewportIdRef.current,
      hotViewportGrip: hotViewportGripRef.current,
      isPanning: isPanningRef.current,
      hoveredLeaderArm: hoveredLeaderArmPayload,
      editingLeaderId,
      animTimeMs: animNow,
      reducedMotion: isReducedMotion,
    });

    const isSearchPinging = Boolean(searchHighlightWorld) && searchPingUntilRef.current > animNow;
    const keepLeaderAnimRunning =
      !isReducedMotion &&
      !isPanningRef.current &&
      ((animState.progress > 0.005 && animState.progress < 0.999) ||
        Boolean(hoveredLeaderArmPayload) ||
        Boolean(editingLeaderId) ||
        isSearchPinging);
    if (keepLeaderAnimRunning) {
      scheduleCanvasRenderRef.current?.();
    }
  }, [getEffectiveCamera, getSpaceEntities, resolvedPlatform, searchHighlightWorld, touchCrosshairMode]);

  renderNowRef.current = renderNow;

  const scheduleCanvasRender = useCallback(() => {
    if (rafIdRef.current !== null) return;
    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = null;
      renderNow();
    });
  }, [renderNow]);
  scheduleCanvasRenderRef.current = scheduleCanvasRender;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    scheduleCanvasRender();
  }, [leaderEditorState, spotTextEdit, scheduleCanvasRender]);

  const requestView3dPreset = useCallback((preset: Cad3DViewPreset) => {
    setView3dPresetRequest({ preset, seq: Date.now() + Math.random() });
  }, []);

  const changeModuleMode = useCallback(
    (nextMode: WorkspaceModuleMode) => {
      setModuleMode(nextMode);
      if (nextMode !== '2d') {
        const cur = docRef.current;
        const lay = cur.layouts.find((l) => l.id === cur.activeLayoutId);
        if (lay && !lay.isModel) {
          switchLayout('model', cur);
        }
      }
      if (nextMode === '3d') {
        const inWorld3d =
          workspacePresetRef.current === 'world3d' ||
          workspaceSystemRef.current.activeWorkspaceId === 'world3d';
        setRibbonTab(inWorld3d ? 'Civil 3D' : '3D Modeling');
      }
      appendLog(
        nextMode === '2d'
          ? 'Switched to 2D Drafting Viewport.'
          : nextMode === 'split'
            ? 'Switched to Synchronized Split 2D + 3D Modeling Viewports.'
            : 'Switched to Interactive 3D Solid Modeling Viewport.',
        'info'
      );
    },
    [appendLog, switchLayout]
  );

  useEffect(() => {
    scheduleCanvasRender();
  }, [moduleMode, scheduleCanvasRender]);

  const zoomByFactor = useCallback(
    (factor: number, anchorScreen?: Point2D) => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const anchor = anchorScreen || { x: rect.width / 2, y: rect.height / 2 };
      const currentDoc = docRef.current;
      const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      const vpId = lay && !lay.isModel ? activeViewportIdRef.current : null;
      const activeVp = vpId ? lay.viewports.find((v) => v.id === vpId) : null;

      if (activeVp && !activeVp.locked) {
        const { height: sheetH } = getPaperSheetSizeMm(lay);
        const effBefore = getViewportModelCamera(activeVp, sheetH, cameraRef.current);
        const worldAnchor = screenToWorld(anchor, effBefore);
        const vpScreenX = cameraRef.current.panX + (activeVp.x + activeVp.width / 2) * cameraRef.current.zoom;
        const vpScreenY = cameraRef.current.panY - (sheetH - activeVp.y - activeVp.height / 2) * cameraRef.current.zoom;
        const dxCenter = anchor.x - vpScreenX;
        const dyCenter = vpScreenY - anchor.y;
        const nextScale = Math.max(1e-6, Math.min(1000, activeVp.modelScale * factor));
        const newZoom = Math.max(1e-6, nextScale * cameraRef.current.zoom);
        const nextCenter = {
          x: worldAnchor.x - dxCenter / newZoom,
          y: worldAnchor.y - dyCenter / newZoom,
        };
        const nextDoc: DrawingDocument = {
          ...currentDoc,
          layouts: currentDoc.layouts.map((l) =>
            l.id === lay.id
              ? {
                  ...l,
                  viewports: l.viewports.map((v) =>
                    v.id === activeVp.id ? { ...v, modelScale: nextScale, modelCenter: nextCenter } : v
                  ),
                }
              : l
          ),
        };
        docRef.current = nextDoc;
        scheduleCanvasRender();
        scheduleCameraStateSync();
        return;
      }

      const cam = cameraRef.current;
      const newZoom = Math.max(1e-9, Math.min(10000, cam.zoom * factor));
      const ratio = newZoom / cam.zoom;
      cameraRef.current = {
        zoom: newZoom,
        panX: anchor.x - (anchor.x - cam.panX) * ratio,
        panY: anchor.y - (anchor.y - cam.panY) * ratio,
      };
      scheduleCanvasRender();
      scheduleCameraStateSync();
    },
    [scheduleCameraStateSync, scheduleCanvasRender]
  );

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
    const nextCam: ViewportCamera = {
      zoom,
      panX: rect.width / 2 - cx * zoom,
      panY: rect.height / 2 + cy * zoom,
    };
    recordCameraHistory(cameraRef.current);
    animateCameraTo(nextCam, { durationMs: 240 });
  }, [animateCameraTo, doc.blocks, recordCameraHistory]);

  const baseEntityProps = useCallback(
    () => ({
      layerId: doc.activeLayerId,
      color: doc.settings.cecolor || 'BYLAYER',
      linetype: 'BYLAYER' as const,
      lineweight: -1,
      transparency: doc.settings.cetransparency ?? 0,
    }),
    [doc.activeLayerId, doc.settings.cecolor, doc.settings.cetransparency]
  );

  const isLayerLocked = useCallback(
    (layerId: string) => Boolean(docRef.current.layers.find((l) => l.id === layerId)?.locked),
    []
  );

  const visibleEntities = useMemo(() => {
    const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
    const activeLay = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];
    const spaceEnts = !activeLay || activeLay.isModel || activeViewportId ? doc.entities : (activeLay.paperEntities || []);
    const vis = spaceEnts.filter((e) => {
      if (isolatedHiddenIds.has(e.id)) return false;
      const l = layerMap.get(e.layerId);
      return !l || (l.visible && !l.frozen);
    });
    visibleEntitiesRef.current = vis;
    hasLinearOrAlignedDimRef.current = spaceEnts.some(
      (e) => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned')
    );
    cachedVisDocRef.current = doc;
    cachedVisVpIdRef.current = activeViewportId;
    cachedVisHiddenRef.current = isolatedHiddenIds;
    return vis;
  }, [activeViewportId, doc, doc.activeLayoutId, doc.entities, doc.layers, doc.layouts, isolatedHiddenIds]);

  useEffect(() => {
    if (doc.settings.pickAdd === 0) {
      setMultiSelectMode(false);
    } else if (doc.settings.pickAdd === 1 || doc.settings.pickAdd === 2) {
      setMultiSelectMode(true);
    }
  }, [doc.settings.pickAdd]);

  const toggleMultiSelectPickAdd = useCallback(() => {
    setMultiSelectMode((prevMulti) => {
      const nextMulti = !prevMulti;
      const nextPickAdd: PickAddMode = nextMulti ? 2 : 0;
      updateDocument(
        (prevDoc) => ({
          ...prevDoc,
          settings: { ...prevDoc.settings, pickAdd: nextPickAdd },
        }),
        false
      );
      return nextMulti;
    });
  }, [updateDocument]);

  const performCutClipboard = useCallback(
    (ents: CadEntity[], basePt: Point2D | null = null) => {
      if (ents.length === 0) {
        appendLog('CUT: Select at least one object first.', 'info');
        return false;
      }
      const unlocked = ents.filter((e) => !isLayerLocked(e.layerId));
      const lockedCount = ents.length - unlocked.length;
      if (unlocked.length === 0) {
        appendLog('CUT: Selected object(s) are on locked layer(s).', 'error');
        return false;
      }
      const cutIds = new Set(unlocked.map((e) => e.id));
      clipboardRef.current = unlocked;
      clipboardBasePointRef.current = basePt;
      setClipboard(unlocked);
      setClipboardBasePoint(basePt);
      updateSpaceEntities((all) => all.filter((e) => !cutIds.has(e.id)), true);
      setSelectedIds(new Set());
      const baseNote = basePt ? ` with base (${basePt.x.toFixed(1)}, ${basePt.y.toFixed(1)})` : '';
      appendLog(
        lockedCount > 0
          ? `CUT${basePt ? 'BASE' : 'CLIP'}: Moved ${unlocked.length} object(s) to clipboard${baseNote} (${lockedCount} locked skipped).`
          : `CUT${basePt ? 'BASE' : 'CLIP'}: Moved ${unlocked.length} object(s) to clipboard${baseNote}.`,
        'info'
      );
      return true;
    },
    [appendLog, isLayerLocked, updateSpaceEntities]
  );

  const performCopyClipboard = useCallback(
    (ents: CadEntity[], basePt: Point2D | null = null) => {
      if (ents.length === 0) {
        appendLog('COPYCLIP: Select at least one object first.', 'info');
        return false;
      }
      clipboardRef.current = ents;
      clipboardBasePointRef.current = basePt;
      setClipboard(ents);
      setClipboardBasePoint(basePt);
      const baseNote = basePt ? ` with base (${basePt.x.toFixed(1)}, ${basePt.y.toFixed(1)})` : '';
      appendLog(`COPY${basePt ? 'BASE' : 'CLIP'}: Copied ${ents.length} object(s) to clipboard${baseNote}.`, 'info');
      return true;
    },
    [appendLog]
  );

  const performCopyLink = useCallback(() => {
    const curDoc = docRef.current;
    const cw = canvasRef.current?.clientWidth || 1000;
    const ch = canvasRef.current?.clientHeight || 700;
    const centerWorld = screenToWorld({ x: cw / 2, y: ch / 2 }, cameraRef.current);
    const fname = encodeURIComponent(curDoc.metadata.filename || 'Drawing1.dwg');
    const lay = encodeURIComponent(curDoc.activeLayoutId || 'model');
    const selList = Array.from(selectedIdsRef.current);
    const linkUri = `cadmaster://drawing/${fname}?layout=${lay}&x=${centerWorld.x.toFixed(2)}&y=${centerWorld.y.toFixed(2)}&zoom=${cameraRef.current.zoom.toFixed(4)}${selList.length > 0 ? `&sel=${selList.slice(0, 8).join(',')}` : ''}`;
    setCopiedLink(linkUri);
    try {
      void navigator.clipboard?.writeText(linkUri);
    } catch {
      // Clipboard API may require user gesture/permissions; internal copiedLink always succeeds.
    }
    showSaveToast('Drawing link copied to clipboard.', 'success');
    appendLog(`COPYLINK: Copied link "${linkUri}".`, 'info');
    return linkUri;
  }, [appendLog, showSaveToast]);

  const performPasteAtPoint = useCallback(
    (
      insertPt: Point2D,
      opts?: { scale?: number; rotationDeg?: number; asBlock?: boolean; blockName?: string; entitiesOverride?: CadEntity[] }
    ) => {
      const sourceEnts = opts?.entitiesOverride ?? clipboardRef.current;
      if (sourceEnts.length === 0) {
        appendLog('PASTE: Clipboard is empty.', 'info');
        return false;
      }
      const blocks = docRef.current.blocks;
      const origin = clipboardBasePointRef.current ?? computeEntitiesOrigin(sourceEnts, blocks);
      const scaleVal = opts?.scale && opts.scale > 0 ? opts.scale : 1;
      const rotDeg = opts?.rotationDeg || 0;

      if (opts?.asBlock) {
        let blkName = (opts.blockName || '').trim();
        if (!blkName) {
          let n = 1;
          while (blocks[`PASTE_BLK_${n}`]) n++;
          blkName = `PASTE_BLK_${n}`;
        }
        const normalizedEnts = sourceEnts.map((e) => ({
          ...translateEntity(e, { x: -origin.x, y: -origin.y }),
          id: createId(e.type),
        }));
        const refId = createId('blk');
        updateDocument(
          (prev) => {
            const nextBlocks = {
              ...prev.blocks,
              [blkName]: {
                name: blkName,
                basePoint: { x: 0, y: 0 },
                entities: normalizedEnts,
                category: 'General' as const,
                description: `Pasted block (${normalizedEnts.length} objects)`,
              },
            };
            const blkRef: CadEntity = {
              ...baseEntityProps(),
              id: refId,
              type: 'blockref',
              blockName: blkName,
              position: insertPt,
              scaleX: scaleVal,
              scaleY: scaleVal,
              rotation: rotDeg,
            };
            const activeLay = prev.layouts.find((l) => l.id === prev.activeLayoutId);
            if (activeLay && !activeLay.isModel && !activeViewportId) {
              return {
                ...prev,
                blocks: nextBlocks,
                layouts: prev.layouts.map((l) =>
                  l.id === activeLay.id ? { ...l, paperEntities: [...(l.paperEntities || []), blkRef] } : l
                ),
              };
            }
            return {
              ...prev,
              blocks: nextBlocks,
              entities: [...prev.entities, blkRef],
            };
          },
          true
        );
        setSelectedIds(new Set([refId]));
        showSaveToast(`Pasted ${sourceEnts.length} object(s) as Block "${blkName}".`, 'success');
        appendLog(`PASTEBLOCK: Created block "${blkName}" at (${insertPt.x.toFixed(1)}, ${insertPt.y.toFixed(1)}).`, 'info');
        return true;
      }

      const delta = sub(insertPt, origin);
      const pasted = sourceEnts.map((e) => {
        let next = translateEntity(e, delta);
        if (Math.abs(scaleVal - 1) > 1e-6) {
          next = scaleEntity(next, insertPt, scaleVal);
        }
        if (Math.abs(rotDeg) > 1e-6) {
          next = rotateEntity(next, insertPt, degToRad(rotDeg));
        }
        return { ...next, id: createId(e.type) };
      });
      updateSpaceEntities((ents) => [...ents, ...pasted], true);
      setSelectedIds(new Set(pasted.map((p) => p.id)));
      appendLog(`PASTECLIP: Pasted ${pasted.length} object(s) at (${insertPt.x.toFixed(1)}, ${insertPt.y.toFixed(1)}).`, 'info');
      return true;
    },
    [activeViewportId, appendLog, baseEntityProps, showSaveToast, updateDocument, updateSpaceEntities]
  );

  const performPasteOriginal = useCallback(() => {
    const sourceEnts = clipboardRef.current;
    if (sourceEnts.length === 0) {
      appendLog('PASTEORIG: Clipboard is empty.', 'info');
      return false;
    }
    const pasted = sourceEnts.map((e) => ({
      ...translateEntity(e, { x: 0, y: 0 }),
      id: createId(e.type),
    }));
    updateSpaceEntities((ents) => [...ents, ...pasted], true);
    setSelectedIds(new Set(pasted.map((p) => p.id)));
    showSaveToast(`Pasted ${pasted.length} object(s) to original coordinates.`, 'success');
    appendLog(`PASTEORIG: Pasted ${pasted.length} object(s) at original coordinates.`, 'info');
    return true;
  }, [appendLog, showSaveToast, updateSpaceEntities]);

  const applyHyperlinkToSelectionOrPlace = useCallback(
    (rawUrl: string) => {
      const cleanUrl = rawUrl.trim();
      if (!cleanUrl) return;
      const selIds = selectedIdsRef.current;
      if (selIds.size > 0) {
        let updatedCount = 0;
        updateSpaceEntities(
          (ents) =>
            ents.map((e) => {
              if (selIds.has(e.id) && !isLayerLocked(e.layerId)) {
                updatedCount++;
                return { ...e, hyperlink: cleanUrl };
              }
              return e;
            }),
          true
        );
        if (updatedCount > 0) {
          showSaveToast(`Attached hyperlink to ${updatedCount} object(s).`, 'success');
          appendLog(`PASTEASHYPERLINK: Attached "${cleanUrl}" to ${updatedCount} object(s).`, 'info');
        } else {
          appendLog('PASTEASHYPERLINK: Selected objects are on locked layers.', 'error');
        }
        return;
      }
      const cw = canvasRef.current?.clientWidth || 1000;
      const ch = canvasRef.current?.clientHeight || 700;
      const centerWorld = screenToWorld({ x: cw / 2, y: ch / 2 }, cameraRef.current);
      const id = createId('mtxt');
      const curDoc = docRef.current;
      const h =
        curDoc.textStyles.find((s) => s.id === curDoc.activeTextStyleId)?.height ||
        curDoc.dimStyles.find((d) => d.id === curDoc.activeDimStyleId)?.textHeight ||
        180;
      updateSpaceEntities(
        (ents) => [
          ...ents,
          {
            ...baseEntityProps(),
            id,
            type: 'mtext',
            position: centerWorld,
            text: cleanUrl,
            height: h,
            width: Math.max(h * 12, cleanUrl.length * h * 0.62),
            rotation: 0,
            align: 'left',
            justify: 'ML',
            styleId: curDoc.activeTextStyleId || 'txt_standard',
            color: '#38bdf8',
            hyperlink: cleanUrl,
          },
        ],
        true
      );
      setSelectedIds(new Set([id]));
      showSaveToast('Placed hyperlink annotation in drawing.', 'success');
      appendLog(`PASTEASHYPERLINK: Inserted hyperlink MText "${cleanUrl}".`, 'info');
    },
    [appendLog, baseEntityProps, isLayerLocked, showSaveToast, updateSpaceEntities]
  );

  const performPasteAsHyperlink = useCallback(
    (explicitUrl?: string) => {
      const candidate = (explicitUrl ?? copiedLink).trim();
      if (candidate) {
        applyHyperlinkToSelectionOrPlace(candidate);
        return;
      }
      setTextModalPrompt({
        title: selectedIdsRef.current.size > 0 ? 'Paste as Hyperlink (Attach to Selection)' : 'Paste as Hyperlink (Insert Link Text)',
        defaultVal: 'https://',
        hint: 'Enter a URL, file path, or cadmaster:// drawing link to attach.',
        onConfirm: (val) => applyHyperlinkToSelectionOrPlace(val),
      });
    },
    [applyHyperlinkToSelectionOrPlace, copiedLink]
  );

  useEffect(() => {
    const prev = prevActiveSelectionSnapshotRef.current;
    const sameSize = prev.size === selectedIds.size;
    let identical = sameSize;
    if (identical) {
      for (const id of selectedIds) {
        if (!prev.has(id)) {
          identical = false;
          break;
        }
      }
    }
    if (!identical) {
      if (prev.size > 0) {
        previousSelectionIdsRef.current = new Set(prev);
      }
      prevActiveSelectionSnapshotRef.current = new Set(selectedIds);
    }
  }, [selectedIds]);

  const openBlockPromptForSelection = useCallback(
    (ids: string[]) => {
      const selSet = new Set(ids);
      const chosen = getSpaceEntities(docRef.current).filter((e) => selSet.has(e.id));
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
          updateDocument((prev) => {
            const activeLay = prev.layouts.find((l) => l.id === prev.activeLayoutId) || prev.layouts[0];
            const inModel = !activeLay || activeLay.isModel || Boolean(activeViewportIdRef.current);
            const blkRef: CadEntity = {
              ...baseEntityProps(),
              id: createId('blk'),
              type: 'blockref',
              blockName: clean,
              position: basePt,
              scaleX: 1,
              scaleY: 1,
              rotation: 0,
            };
            const blkUnit = prev.settings.units;
            const nextBlocks = {
              ...prev.blocks,
              [clean]: {
                name: clean,
                category: 'General' as const,
                unitSystem: unitNameToBlockSystem(blkUnit),
                unit: blkUnit,
                insunits: UNIT_DEFINITIONS[blkUnit]?.insunits ?? 0,
                basePoint: basePt,
                entities: chosen,
                description: 'User-defined block',
              },
            };
            if (inModel) {
              return {
                ...prev,
                blocks: nextBlocks,
                entities: [...prev.entities.filter((e) => !selSet.has(e.id)), blkRef],
              };
            }
            return {
              ...prev,
              blocks: nextBlocks,
              layouts: prev.layouts.map((l) =>
                l.id === activeLay.id
                  ? { ...l, paperEntities: [...(l.paperEntities || []).filter((e) => !selSet.has(e.id)), blkRef] }
                  : l
              ),
            };
          });
          setSelectedIds(new Set());
          appendLog(`Block "${clean}" created from ${chosen.length} objects.`, 'info');
        },
      });
    },
    [appendLog, baseEntityProps, getSpaceEntities, updateDocument]
  );

  const runJoinForIds = useCallback(
    (ids: string[]) => {
      const selSet = new Set(ids);
      const rawSel = getSpaceEntities(docRef.current).filter((e) => selSet.has(e.id) && !isLayerLocked(e.layerId));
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
        updateSpaceEntities((ents) => {
          const nextEntities: CadEntity[] = [];
          for (const e of ents) {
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
          return nextEntities;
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
    [appendLog, getSpaceEntities, isLayerLocked, updateSpaceEntities]
  );

  const openFullLeaderEditorForEntity = useCallback((ent: LeaderEntity, overrideText?: string) => {
    const curDoc = docRef.current;
    setSpotTextEdit(null);
    setLeaderEditorState({
      mode: 'edit',
      isMulti: ent.isMulti,
      entityId: ent.id,
      initialText: overrideText !== undefined ? overrideText : ent.text,
      initialOptions: leaderOptionsFromEntity(ent, curDoc),
      initialSide: resolveLeaderLandingSide(ent),
      branchCount: ent.branches?.length || 0,
    });
  }, []);

  const openSpotTextForEntity = useCallback(
    (ent: SpotTextEntity) => {
      if (isLayerLocked(ent.layerId)) {
        appendLog('TEXTEDIT: Entity is on a locked layer.', 'error');
        return;
      }
      const curDoc = docRef.current;
      let worldAnchor: Point2D;
      if (ent.type === 'text' || ent.type === 'mtext' || ent.type === 'attdef') {
        worldAnchor = { ...ent.position };
      } else if (ent.type === 'leader') {
        const lastPt = ent.points[ent.points.length - 1] || { x: 0, y: 0 };
        worldAnchor = { ...lastPt };
      } else {
        const bb = getEntityBBox(ent, curDoc.blocks);
        worldAnchor = bb ? { x: (bb.minX + bb.maxX) / 2, y: (bb.minY + bb.maxY) / 2 } : { x: 0, y: 0 };
      }
      setSpotTextEdit({ entityId: ent.id, worldAnchor });
    },
    [appendLog, isLayerLocked]
  );

  const handleCommitSpotText = useCallback(
    (entityId: string, payload: SpotTextCommitPayload) => {
      const target = getSpaceEntities(docRef.current).find((item) => item.id === entityId);
      setSpotTextEdit(null);
      if (!target) return;
      if (isLayerLocked(target.layerId)) {
        appendLog('TEXTEDIT: Entity is on a locked layer.', 'error');
        return;
      }
      if (target.type === 'text' || target.type === 'mtext') {
        if (!payload.text.trim()) return;
        updateSpaceEntities(
          (ents) =>
            ents.map((item) =>
              item.id === entityId && (item.type === 'text' || item.type === 'mtext')
                ? {
                    ...item,
                    text: payload.text,
                    height: payload.height ?? item.height,
                    rotation: payload.rotation ?? item.rotation,
                    styleId: payload.styleId ?? item.styleId,
                    align: payload.align ?? item.align,
                    color: payload.color ?? item.color,
                  }
                : item
            ),
          true
        );
        appendLog(`Updated ${target.type.toUpperCase()} contents.`, 'info');
        return;
      }
      if (target.type === 'attdef') {
        updateSpaceEntities(
          (ents) =>
            ents.map((item) =>
              item.id === entityId && item.type === 'attdef'
                ? {
                    ...item,
                    tag: payload.tag || item.tag,
                    prompt: payload.prompt !== undefined ? payload.prompt : item.prompt,
                    defaultValue: payload.text,
                    height: payload.height ?? item.height,
                    rotation: payload.rotation ?? item.rotation,
                    styleId: payload.styleId ?? item.styleId,
                    align: payload.align ?? item.align,
                    color: payload.color ?? item.color,
                  }
                : item
            ),
          true
        );
        appendLog(`Updated ATTDEF "${payload.tag || target.tag}".`, 'info');
        return;
      }
      if (target.type === 'leader') {
        updateSpaceEntities(
          (ents) =>
            ents.map((item) =>
              item.id === entityId && item.type === 'leader'
                ? {
                    ...item,
                    text: payload.text,
                    textHeight: payload.height ?? item.textHeight,
                    textAlign: payload.align ?? item.textAlign,
                    textColor: payload.color ?? item.textColor,
                  }
                : item
            ),
          true
        );
        appendLog(`Updated ${target.isMulti ? 'MLEADER' : 'LEADER'} text.`, 'info');
        return;
      }
      if (target.type === 'dimension') {
        const clean = payload.text.trim() === '<>' ? '' : payload.text.trim();
        updateSpaceEntities(
          (ents) =>
            ents.map((item) =>
              item.id === entityId && item.type === 'dimension'
                ? { ...item, overrideText: clean }
                : item
            ),
          true
        );
        appendLog(
          clean ? `Dimension text set to "${clean}".` : 'Dimension restored to automatic measurement.',
          'info'
        );
      }
    },
    [appendLog, getSpaceEntities, isLayerLocked, updateSpaceEntities]
  );

  const openEditTextForEntity = useCallback(
    (ent: CadEntity) => {
      if (isLayerLocked(ent.layerId)) {
        appendLog('TEXTEDIT: Entity is on a locked layer.', 'error');
        return;
      }
      if (ent.type === 'text' || ent.type === 'mtext' || ent.type === 'attdef' || ent.type === 'dimension') {
        openSpotTextForEntity(ent);
        return;
      }
      if (ent.type === 'leader') {
        openFullLeaderEditorForEntity(ent);
      }
    },
    [appendLog, isLayerLocked, openFullLeaderEditorForEntity, openSpotTextForEntity]
  );

  const resolveDxfVersionFromSaveAs = (fmt?: SaveAsFormat): DxfAcadVersion => {
    switch (fmt) {
      case 'dwg_2018':
      case 'dxf_2018':
        return 'AC1032';
      case 'dwg_2013':
      case 'dxf_2013':
        return 'AC1027';
      case 'dwg_2010':
      case 'dxf_2010':
        return 'AC1024';
      case 'dwg_2007':
      case 'dxf_2007':
        return 'AC1021';
      case 'dwg_2004':
      case 'dxf_2004':
        return 'AC1018';
      case 'dwg_r14':
        return 'AC1014';
      case 'dxf_r12':
        return 'AC1009';
      case 'dwg_2000':
      case 'dwg':
      case 'dxf_2000':
      case 'dxf':
      default:
        return 'AC1015';
    }
  };

  const mapSaveAsToDiskExt = (fmt: SaveAsFormat): ExportDiskFormat => {
    if (fmt === 'dwg' || fmt.startsWith('dwg_')) return 'dwg';
    if (fmt === 'dxf' || fmt.startsWith('dxf_')) return 'dxf';
    if (fmt === 'local') return 'cadmaster';
    return fmt as ExportDiskFormat;
  };

  const mapExtToDefaultSaveAsFormat = (ext: ExportDiskFormat): SaveAsFormat => {
    if (ext === 'dwg') return 'dwg_2018';
    if (ext === 'dxf') return 'dxf_2018';
    if (ext === 'stl' || ext === 'obj') return 'cadmaster';
    return ext;
  };

  const buildEditableDocumentPayload = useCallback(
    (
      targetDoc: DrawingDocument,
      format: EditableDiskFormat,
      acadVer?: DxfAcadVersion
    ): { payload: FileSavePayload; count: number } | null => {
      if (format === 'dwg' || format === 'dxf' || format === 'dwt' || format === 'dws') {
        const report = exportToDxf(targetDoc, {
          acadVer: acadVer || (format === 'dwg' ? 'AC1032' : format === 'dxf' ? 'AC1015' : 'AC1027'),
          standardsOnly: format === 'dws',
        });
        if (!report.dxfText) return null;
        const mime =
          format === 'dwg'
            ? 'application/octet-stream'
            : format === 'dxf'
              ? 'application/dxf'
              : 'text/plain';
        return {
          payload: { text: report.dxfText, mimeType: mime },
          count: report.importedEntities,
        };
      }
      if (format === 'cmd') {
        return {
          payload: { text: serializeCmdDocument(targetDoc), mimeType: CMD_MIME_TYPE },
          count: targetDoc.entities.length,
        };
      }
      return {
        payload: { text: serializeNativeDocument(targetDoc), mimeType: 'application/json' },
        count: targetDoc.entities.length,
      };
    },
    []
  );

  const commitDiskSaveSuccess = useCallback(
    (
      savedDoc: DrawingDocument,
      target: FileSaveTarget | null,
      customToast?: string,
      saveFormatProfile?: SaveAsFormat
    ) => {
      const saveRes = saveRecentFile(savedDoc);
      saveAutoRecoverySnapshot(savedDoc);
      docRef.current = savedDoc;
      isDirtyRef.current = false;
      setDoc(savedDoc);
      setIsDirty(false);
      setRecentRefresh((n) => n + 1);
      const currentTabId = activeTabIdRef.current;
      bindTabFileTarget(currentTabId, target);
      const updatedTabs = tabsRef.current.map((t) =>
        t.id === currentTabId
          ? {
              ...t,
              doc: savedDoc,
              isDirty: false,
              hasSavedOnce: true,
              lastSaveFormat: saveFormatProfile || t.lastSaveFormat,
              diskFilePath: target?.kind === 'electron' ? target.filePath : undefined,
              diskFileFormat: target?.kind === 'electron' ? target.format : undefined,
            }
          : t
      );
      setTabs(updatedTabs);
      persistWorkspaceNow(updatedTabs, currentTabId);
      if (customToast) {
        showSaveToast(customToast, 'success');
      } else if (!saveRes.ok) {
        showSaveToast(`Saved "${savedDoc.metadata.filename}".`, 'success');
      }
    },
    [bindTabFileTarget, persistWorkspaceNow, showSaveToast]
  );

  const saveDocumentAs = useCallback(
    async (
      format: SaveAsFormat,
      baseName: string,
      options?: Partial<SaveAsOptions>
    ): Promise<boolean> => {
      const currentDoc = docRef.current;
      const cleanBase = baseName.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Drawing';

      if (format === 'local' || options?.destination === 'workspace') {
        const requestedExt = format === 'local'
          ? /\.([a-z0-9]+)$/i.test(cleanBase)
            ? ''
            : currentDoc.metadata.filename.toLowerCase().endsWith('.dxf')
              ? '.dxf'
              : currentDoc.metadata.filename.toLowerCase().endsWith('.cmd')
                ? '.cmd'
                : '.dwg'
          : `.${mapSaveAsToDiskExt(format)}`;
        const nextFilename = requestedExt ? `${cleanBase.replace(/\.(dwg|cmd|dxf|dwt|dws|cadmaster|json|svg|png|pdf)$/i, '') || 'Drawing1'}${requestedExt}` : cleanBase;
        const nextDoc: DrawingDocument = {
          ...currentDoc,
          metadata: { ...currentDoc.metadata, filename: nextFilename, modifiedAt: new Date().toISOString() },
        };
        const saveRes = saveRecentFile(nextDoc);
        if (!saveRes.ok) {
          const errMsg = saveRes.error || 'Failed to save drawing to Workspace Library.';
          showSaveToast(errMsg, 'error');
          appendLog(errMsg, 'error');
          return false;
        }
        saveAutoRecoverySnapshot(nextDoc);
        docRef.current = nextDoc;
        isDirtyRef.current = false;
        setDoc(nextDoc);
        setIsDirty(false);
        setRecentRefresh((n) => n + 1);
        const currentTabId = activeTabIdRef.current;
        const updatedTabs: DrawingTab[] = tabsRef.current.map((t) =>
          t.id === currentTabId
            ? {
                ...t,
                doc: nextDoc,
                isDirty: false,
                hasSavedOnce: true,
                lastSaveFormat: format,
              }
            : t
        );
        setTabs(updatedTabs);
        persistWorkspaceNow(updatedTabs, currentTabId);
        showSaveToast(`Saved "${nextFilename}" to Workspace Library.`, 'success');
        appendLog(`Saved ${nextFilename} to Workspace Library.`, 'info');
        return true;
      }

      const diskExt = mapSaveAsToDiskExt(format);
      if (
        diskExt === 'dwg' ||
        diskExt === 'cmd' ||
        diskExt === 'dxf' ||
        diskExt === 'dwt' ||
        diskExt === 'dws' ||
        diskExt === 'cadmaster' ||
        diskExt === 'json'
      ) {
        const suggestedName = normalizeSaveFilename(cleanBase, diskExt);
        const previewDoc: DrawingDocument = {
          ...currentDoc,
          metadata: { ...currentDoc.metadata, filename: suggestedName, modifiedAt: new Date().toISOString() },
        };
        const acadVer = resolveDxfVersionFromSaveAs(format);
        let builtEntityCount = currentDoc.entities.length;
        let res: Awaited<ReturnType<typeof saveLocalFileWithPicker>>;
        try {
          res = await saveLocalFileWithPicker(suggestedName, diskExt, () => {
            const built = buildEditableDocumentPayload(previewDoc, diskExt, acadVer);
            if (!built) {
              throw new Error(`Nothing to export to .${diskExt.toUpperCase()}.`);
            }
            builtEntityCount = built.count;
            return built.payload;
          });
        } catch (err) {
          showSaveToast(err instanceof Error ? err.message : `Nothing to export to .${diskExt.toUpperCase()}.`, 'error');
          return false;
        }
        if (res.status === 'canceled') {
          appendLog('Save cancelled.', 'info');
          return false;
        }
        if (res.status === 'error') {
          showSaveToast(res.error, 'error');
          appendLog(`Save failed: ${res.error}`, 'error');
          return false;
        }
        const finalDoc: DrawingDocument = {
          ...currentDoc,
          metadata: { ...currentDoc.metadata, filename: res.fileName, modifiedAt: new Date().toISOString() },
        };
        if (res.status === 'saved') {
          commitDiskSaveSuccess(
            finalDoc,
            res.target,
            `Saved "${res.fileName}" (${diskExt.toUpperCase()}). Ctrl+S updates this file in-place.`,
            format
          );
          appendLog(`Saved "${res.fileName}" (${builtEntityCount} entities) — same-file Ctrl+S active.`, 'info');
        } else {
          commitDiskSaveSuccess(
            finalDoc,
            null,
            `Saved & downloaded "${res.fileName}" (${builtEntityCount} entities).`,
            format
          );
          appendLog(`Saved & downloaded "${res.fileName}" (${builtEntityCount} entities).`, 'info');
        }
        return true;
      }

      if (diskExt === 'pdf') {
        const suggestedName = normalizeSaveFilename(cleanBase, 'pdf');
        const activeLay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
        const setup: PageSetup = {
          paperSize: options?.paperSize || (!activeLay?.isModel && activeLay?.paperSize) || 'A3',
          orientation: options?.orientation || (!activeLay?.isModel && activeLay?.orientation) || 'landscape',
          plotArea: 'extents',
          scaleMode: 'fit',
          customScale: 1,
          colorMode: options?.colorMode || 'color',
          useLineweights: true,
        };
        const res = await saveLocalFileWithPicker(suggestedName, 'pdf', async () => {
          const { bytes: pdfBytes } = await exportPdfAsync(currentDoc, setup);
          return { bytes: pdfBytes, mimeType: 'application/pdf' };
        });
        if (res.status === 'canceled') return false;
        if (res.status === 'error') {
          showSaveToast(res.error, 'error');
          return false;
        }
        if (options?.alsoSaveWorkspace !== false) {
          saveRecentFile(currentDoc);
          setRecentRefresh((n) => n + 1);
        }
        showSaveToast(`Exported Vector PDF "${res.fileName}".`, 'success');
        appendLog(`Exported Vector PDF "${res.fileName}" (${setup.paperSize} ${setup.orientation}).`, 'info');
        return true;
      }

      if (diskExt === 'svg') {
        const nextFilename = normalizeSaveFilename(cleanBase, 'svg');
        const res = await saveLocalFileWithPicker(nextFilename, 'svg', async () => {
          const { result } = await exportSvgAsync(currentDoc, {
            background: options?.background || 'dark',
          });
          return { text: result.svgText, mimeType: 'image/svg+xml' };
        });
        if (res.status === 'canceled') return false;
        if (res.status === 'error') {
          showSaveToast(res.error, 'error');
          return false;
        }
        if (options?.alsoSaveWorkspace !== false) {
          saveRecentFile(currentDoc);
          setRecentRefresh((n) => n + 1);
        }
        showSaveToast(
          res.status === 'saved' ? `Saved "${res.fileName}".` : `Exported "${res.fileName}".`,
          'success'
        );
        appendLog(`Exported ${res.fileName} (Vector SVG).`, 'info');
        return true;
      }

      if (diskExt === 'png') {
        const nextFilename = normalizeSaveFilename(cleanBase, 'png');
        try {
          const res = await saveLocalFileWithPicker(nextFilename, 'png', async () => {
            const blob = await renderDocumentToPngBlob(currentDoc, {
              width: 2400,
              height: 1600,
              background: options?.background || 'dark',
            });
            const bytes = new Uint8Array(await blob.arrayBuffer());
            return { bytes, mimeType: 'image/png' };
          });
          if (res.status === 'canceled') return false;
          if (res.status === 'error') {
            showSaveToast(res.error, 'error');
            return false;
          }
          if (options?.alsoSaveWorkspace !== false) {
            saveRecentFile(currentDoc);
            setRecentRefresh((n) => n + 1);
          }
          showSaveToast(
            res.status === 'saved' ? `Saved "${res.fileName}".` : `Exported "${res.fileName}".`,
            'success'
          );
          appendLog(`Exported ${res.fileName} (2400x1600 PNG).`, 'info');
          return true;
        } catch (err) {
          showSaveToast(`PNG export failed: ${(err as Error).message}`, 'error');
          appendLog(`PNG export failed: ${(err as Error).message}`, 'error');
          return false;
        }
      }

      return false;
    },
    [appendLog, buildEditableDocumentPayload, commitDiskSaveSuccess, persistWorkspaceNow, showSaveToast]
  );

  const handleConfirmSaveDialog = useCallback(
    async (req: SaveDialogResultRequest): Promise<{ ok: boolean; error?: string }> => {
      const currentDoc = docRef.current;
      const formatProfile = req.formatId as SaveAsFormat;

      if (req.destination === 'recent') {
        const ok = await saveDocumentAs(formatProfile, req.stem, { destination: 'workspace' });
        return ok ? { ok: true } : { ok: false, error: 'Could not save to Recent Files.' };
      }

      const nextDoc: DrawingDocument = {
        ...currentDoc,
        metadata: {
          ...currentDoc.metadata,
          filename: req.filename,
          modifiedAt: new Date().toISOString(),
        },
      };

      if (req.destination === 'indexeddb') {
        try {
          const saveRes = await idbSaveDocument(
            `ws_${req.filename.toLowerCase()}`,
            nextDoc,
            req.thumbnailSvg || undefined
          );
          if (!saveRes.ok) {
            return { ok: false, error: 'Browser workspace storage refused the write.' };
          }
          saveRecentFile(nextDoc);
          saveAutoRecoverySnapshot(nextDoc);
          docRef.current = nextDoc;
          isDirtyRef.current = false;
          setDoc(nextDoc);
          setIsDirty(false);
          setRecentRefresh((n) => n + 1);
          const currentTabId = activeTabIdRef.current;
          const updatedTabs = tabsRef.current.map((t) =>
            t.id === currentTabId
              ? {
                  ...t,
                  doc: nextDoc,
                  isDirty: false,
                  hasSavedOnce: true,
                  lastSaveFormat: formatProfile,
                }
              : t
          );
          setTabs(updatedTabs);
          persistWorkspaceNow(updatedTabs, currentTabId);
          showSaveToast(`Saved "${req.filename}" to Saved Workspace.`, 'success');
          appendLog(`SAVE: Stored "${req.filename}" in Saved Workspace.`, 'info');
          return { ok: true };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Workspace save failed.';
          showSaveToast(`Save failed: ${message}`, 'error');
          appendLog(`SAVE failed: ${message}`, 'error');
          return { ok: false, error: message };
        }
      }

      // Local computer directory handle write
      if (!req.dirHandle) {
        return { ok: false, error: 'Choose a writable local folder first.' };
      }
      try {
        let payload: { text?: string; bytes?: Uint8Array; mimeType: string };
        if (req.ext === 'pdf') {
          const activeLay =
            nextDoc.layouts.find((l) => l.id === nextDoc.activeLayoutId) || nextDoc.layouts[0];
          const { bytes: pdfBytes } = await exportPdfAsync(nextDoc, {
            paperSize: (!activeLay?.isModel && activeLay?.paperSize) || 'A3',
            orientation: (!activeLay?.isModel && activeLay?.orientation) || 'landscape',
            plotArea: 'extents',
            scaleMode: 'fit',
            customScale: 1,
            colorMode: 'color',
            useLineweights: true,
          });
          payload = {
            bytes: pdfBytes,
            mimeType: 'application/pdf',
          };
        } else if (req.ext === 'svg') {
          const { result: svgRes } = await exportSvgAsync(nextDoc, { background: 'dark' });
          payload = {
            text: svgRes.svgText,
            mimeType: 'image/svg+xml',
          };
        } else if (req.ext === 'png') {
          const blob = await renderDocumentToPngBlob(nextDoc, {
            width: 2400,
            height: 1600,
            background: 'dark',
          });
          payload = {
            bytes: new Uint8Array(await blob.arrayBuffer()),
            mimeType: 'image/png',
          };
        } else {
          const built = buildEditableDocumentPayload(
            nextDoc,
            req.ext,
            resolveDxfVersionFromSaveAs(formatProfile)
          );
          if (!built) {
            return { ok: false, error: 'Unable to serialize drawing in the selected format.' };
          }
          payload = built.payload;
        }

        const fileHandle = await req.dirHandle.getFileHandle(req.filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(payload.bytes ? new Uint8Array(payload.bytes) : (payload.text ?? ''));
        await writable.close();

        if (req.ext !== 'pdf' && req.ext !== 'svg' && req.ext !== 'png') {
          commitDiskSaveSuccess(
            nextDoc,
            {
              kind: 'handle',
              handle: fileHandle,
              fileName: req.filename,
              format: req.ext,
            },
            `Saved "${req.filename}" to "${req.dirHandle.name}".`,
            formatProfile
          );
          appendLog(`SAVE: Wrote "${req.filename}" to "${req.dirHandle.name}".`, 'info');
        } else {
          saveRecentFile(nextDoc);
          setRecentRefresh((n) => n + 1);
          showSaveToast(`Exported "${req.filename}" to "${req.dirHandle.name}".`, 'success');
          appendLog(`EXPORT: Wrote "${req.filename}" to "${req.dirHandle.name}".`, 'info');
        }
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not write file to folder.';
        showSaveToast(`Save failed: ${message}`, 'error');
        appendLog(`SAVE failed: ${message}`, 'error');
        return { ok: false, error: message };
      }
    },
    [
      appendLog,
      buildEditableDocumentPayload,
      commitDiskSaveSuccess,
      persistWorkspaceNow,
      saveDocumentAs,
      showSaveToast,
    ]
  );

  const startCommand = useCallback(
    (cmdId: CadCommandId, launchOpts?: CommandLaunchOptions) => {
      setContextMenu(null);
      setLayoutContextMenu(null);
      setSelectionCycleMenu(null);
      setSpotTextEdit(null);
      selectionBoxRef.current = null;
      selectionLassoRef.current = null;
      selectionCycleHoverIdRef.current = null;
      selectionBoxDraggingRef.current = false;
      selectionBoxIgnoreNextMouseUpRef.current = false;
      hoveredIdRef.current = null;
      hotGripRef.current = null;
      hotViewportGripRef.current = null;
      setIsTwoClickBoxSelecting(false);
      let effectiveCmdId = cmdId;
      const nonRepeatable =
        cmdId === 'UNDO' ||
        cmdId === 'REDO' ||
        cmdId === 'DESELECT' ||
        cmdId === 'CLEANSCREEN' ||
        cmdId === 'OPTIONS';
      if (!nonRepeatable) {
        setLastCommandId(cmdId);
        setRecentCommands((prev) => [cmdId, ...prev.filter((id) => id !== cmdId)].slice(0, 8));
      }
      const currentDoc = docRef.current;
      const activeLay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      const spaceEnts = getSpaceEntities(currentDoc);

      if (
        actionRecordingRef.current &&
        cmdId !== 'ACTRECORD' &&
        cmdId !== 'ACTSTOP' &&
        cmdId !== 'ACTPLAY'
      ) {
        setRecordedSteps((prev) => [
          ...prev,
          { command: cmdId, param: launchOpts?.textParam || undefined },
        ]);
      }

      if (cmdId === 'PSPACE') {
        if (!activeLay || activeLay.isModel) {
          const firstPaper = currentDoc.layouts.find((l) => !l.isModel);
          if (firstPaper) {
            switchLayout(firstPaper.id);
            appendLog(`PSPACE: Switched to ${firstPaper.name}.`, 'info');
          } else {
            createNewPaperLayout();
          }
          return;
        }
        if (maximizedViewportIdRef.current) {
          exitMaximizedViewport(true);
        }
        activeViewportIdRef.current = null;
        setActiveViewportId(null);
        setSelectedIds(new Set());
        appendLog('PSPACE: Switched to Paper Space.', 'info');
        return;
      }
      if (cmdId === 'MSPACE') {
        if (!activeLay || activeLay.isModel) {
          appendLog('MSPACE: Already in Model Space.', 'info');
          return;
        }
        const preferredId =
          (selectedViewportIdRef.current &&
            activeLay.viewports.find((v) => v.id === selectedViewportIdRef.current)?.id) ||
          activeLay.viewports[0]?.id ||
          null;
        if (!preferredId) {
          appendLog('MSPACE: No viewport found on this layout. Use MVIEW to draw one.', 'error');
          return;
        }
        activeViewportIdRef.current = preferredId;
        selectedViewportIdRef.current = null;
        setActiveViewportId(preferredId);
        setSelectedViewportId(null);
        setSelectedIds(new Set());
        appendLog('MSPACE: Activated Paper Space Viewport (double-click outside or run PSPACE to exit).', 'info');
        return;
      }
      if (cmdId === 'VPMAX') {
        maximizeViewportById();
        return;
      }
      if (cmdId === 'VPMIN') {
        if (maximizedViewportIdRef.current) {
          exitMaximizedViewport(true);
          appendLog('VPMIN: Restored viewport to Paper Space.', 'info');
        } else {
          appendLog('VPMIN: No viewport is currently maximized.', 'info');
        }
        return;
      }
      if (cmdId === 'VPORTS') {
        setActiveModal('multi_viewport');
        appendLog('VPORTS: Opened Multi-Viewport Builder.', 'command');
        return;
      }
      if (cmdId === 'MVIEW') {
        if (!activeLay || activeLay.isModel) {
          const firstPaper = currentDoc.layouts.find((l) => !l.isModel);
          if (firstPaper) {
            switchLayout(firstPaper.id);
          } else {
            createNewPaperLayout();
            return;
          }
        }
        activeViewportIdRef.current = null;
        selectedViewportIdRef.current = null;
        setActiveViewportId(null);
        setSelectedViewportId(null);
        setSelectedIds(new Set());
        setLastCommandId('MVIEW');
        setActiveCommand({
          id: 'MVIEW',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('MVIEW: Click two opposite corners on the Paper sheet to insert a new Model Viewport.', 'command');
        return;
      }

      // 3D Solid / Surface Modeling & Visualization Commands
      const primitiveMap: Partial<
        Record<CadCommandId, 'box' | 'cylinder' | 'cone' | 'sphere' | 'pyramid' | 'wedge' | 'torus' | 'helix'>
      > = {
        BOX: 'box',
        CYLINDER: 'cylinder',
        CONE: 'cone',
        SPHERE: 'sphere',
        PYRAMID: 'pyramid',
        WEDGE: 'wedge',
        TORUS: 'torus',
        HELIX: 'helix',
      };
      const primKind = primitiveMap[cmdId];
      if (primKind) {
        const existingSolids = currentDoc.solids3d || [];
        const bbox = currentDoc.entities.length > 0 ? getDocumentBBox(currentDoc.entities, currentDoc.blocks) : null;
        const span = bbox ? Math.max(bbox.maxX - bbox.minX, bbox.maxY - bbox.minY) : 0;
        const scaleMul = span > 600 ? Math.max(1, Math.round(span / 250)) : 1;
        const cx = bbox ? (bbox.minX + bbox.maxX) / 2 : 0;
        const cy = bbox ? (bbox.minY + bbox.maxY) / 2 : 0;
        const idxOffset = existingSolids.length;
        const step = 32 * scaleMul;
        const pos: Point3D = {
          x: cx + ((idxOffset % 4) - 1.5) * step * 0.65,
          y: cy + (Math.floor(idxOffset / 4) - 0.5) * step * 0.65,
          z: 0,
        };
        const sizeOverride: Partial<Solid3DParams> =
          scaleMul > 1
            ? primKind === 'box' || primKind === 'wedge'
              ? { width: 24 * scaleMul, depth: 20 * scaleMul, height: 18 * scaleMul }
              : primKind === 'cylinder'
                ? { radius: 10 * scaleMul, height: 28 * scaleMul }
                : primKind === 'cone' || primKind === 'pyramid'
                  ? { radiusBottom: 12 * scaleMul, height: 26 * scaleMul }
                  : primKind === 'sphere'
                    ? { radius: 12 * scaleMul }
                    : primKind === 'torus'
                      ? { majorRadius: 14 * scaleMul, tubeRadius: 3.5 * scaleMul }
                      : { radius: 10 * scaleMul, height: 32 * scaleMul, tubeRadius: 1.2 * scaleMul }
            : {};
        const newSolid = createPrimitiveSolid(primKind, {
          id: createId('solid3d'),
          layerId: currentDoc.activeLayerId,
          position: pos,
          params: sizeOverride,
        });
        updateDocument(
          (prev) => ({
            ...prev,
            solids3d: [...(prev.solids3d || []), newSolid],
          }),
          true
        );
        setSelectedSolidIds(new Set([newSolid.id]));
        if (moduleMode === '2d') {
          changeModuleMode('3d');
        }
        appendLog(`${cmdId}: Created ${newSolid.name} at (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, 0).`, 'command');
        return;
      }

      if (cmdId === 'EXTRUDE' || cmdId === 'PRESSPULL') {
        const defaultH = launchOpts?.numericParam || currentDoc.settings.extrudeDefaultHeight || 25;
        if (selectedIds.size > 0) {
          const pickedEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
          const created: Solid3DEntity[] = [];
          for (const ent of pickedEnts) {
            const solid = cadEntityToExtrudedSolid(ent, defaultH, createId('solid3d'));
            if (solid) created.push(solid);
          }
          if (created.length === 0) {
            appendLog(`${cmdId}: Select closed 2D profiles (Rectangle, Circle, Ellipse, Polygon, closed Polyline, or Hatch).`, 'error');
            return;
          }
          updateDocument(
            (prev) => ({
              ...prev,
              solids3d: [...(prev.solids3d || []), ...created],
            }),
            true
          );
          setSelectedSolidIds(new Set(created.map((s) => s.id)));
          if (moduleMode === '2d') {
            changeModuleMode('split');
          }
          appendLog(`${cmdId}: Extruded ${created.length} 2D profile(s) to height ${defaultH}.`, 'command');
          return;
        }
        if (cmdId === 'PRESSPULL' && selectedSolidIds.size > 0) {
          const delta = launchOpts?.numericParam || 10;
          updateDocument(
            (prev) => ({
              ...prev,
              solids3d: (prev.solids3d || []).map((s) =>
                selectedSolidIds.has(s.id) && !s.locked
                  ? {
                      ...s,
                      params: {
                        ...s.params,
                        height: Math.max(0.5, (s.params.height ?? 20) + delta),
                      },
                    }
                  : s
              ),
            }),
            true
          );
          appendLog(`PRESSPULL: Adjusted height by +${delta} on selected 3D solid(s).`, 'command');
          return;
        }
        appendLog(`${cmdId}: Select closed 2D entities (or a 3D solid for PRESSPULL) first.`, 'error');
        return;
      }

      if (cmdId === 'REVOLVE') {
        const picked = spaceEnts.filter((e) => selectedIds.has(e.id));
        const sweepDeg = launchOpts?.numericParam || 360;
        const created: Solid3DEntity[] = [];
        for (const ent of picked) {
          const solid = cadEntityToRevolvedSolid(ent, createId('solid3d'), sweepDeg);
          if (solid) created.push(solid);
        }
        if (created.length === 0) {
          appendLog('REVOLVE: Select 2D profile or polyline/arc entities first.', 'error');
          return;
        }
        updateDocument((prev) => ({ ...prev, solids3d: [...(prev.solids3d || []), ...created] }), true);
        setSelectedSolidIds(new Set(created.map((s) => s.id)));
        if (moduleMode === '2d') changeModuleMode('split');
        appendLog(`REVOLVE: Created ${created.length} revolved solid(s) (${sweepDeg}°).`, 'command');
        return;
      }

      if (cmdId === 'SWEEP') {
        const picked = spaceEnts.filter((e) => selectedIds.has(e.id));
        const radius = launchOpts?.numericParam || 2.5;
        const created: Solid3DEntity[] = [];
        for (const ent of picked) {
          const solid = cadEntityToSweptSolid(ent, createId('solid3d'), radius);
          if (solid) created.push(solid);
        }
        if (created.length === 0) {
          appendLog('SWEEP: Select a 2D line, arc, polyline, or spline path first.', 'error');
          return;
        }
        updateDocument((prev) => ({ ...prev, solids3d: [...(prev.solids3d || []), ...created] }), true);
        setSelectedSolidIds(new Set(created.map((s) => s.id)));
        if (moduleMode === '2d') changeModuleMode('split');
        appendLog(`SWEEP: Swept ${created.length} 3D pipe/tube solid(s).`, 'command');
        return;
      }

      if (cmdId === 'LOFT') {
        const picked = spaceEnts.filter((e) => selectedIds.has(e.id));
        const step = launchOpts?.numericParam || 18;
        const lofted = loftEntitiesToSolid(picked, createId('solid3d'), step);
        if (!lofted) {
          appendLog('LOFT: Select 2 or more closed 2D cross-section profiles first.', 'error');
          return;
        }
        updateDocument((prev) => ({ ...prev, solids3d: [...(prev.solids3d || []), lofted] }), true);
        setSelectedSolidIds(new Set([lofted.id]));
        if (moduleMode === '2d') changeModuleMode('split');
        appendLog(`LOFT: Created multi-section lofted solid (${picked.length} profiles).`, 'command');
        return;
      }

      if (cmdId === '3DPLAN') {
        const generated = generate3dBuildingFrom2dPlan(currentDoc);
        if (generated.length === 0) {
          appendLog('3DPLAN: Draw 2D walls, lines, rectangles, or circles first to generate a 3D model.', 'error');
          return;
        }
        updateDocument(
          (prev) => ({
            ...prev,
            solids3d: [...(prev.solids3d || []).filter((s) => !s.id.startsWith('3d_plan_')), ...generated],
          }),
          true
        );
        setSelectedSolidIds(new Set(generated.map((s) => s.id)));
        if (moduleMode === '2d') changeModuleMode('split');
        requestView3dPreset('sw_iso');
        appendLog(`3DPLAN: Generated ${generated.length} 3D walls/columns/volumes from the 2D drawing.`, 'command');
        return;
      }

      if (cmdId === 'UNION' || cmdId === 'SUBTRACT' || cmdId === 'INTERSECT') {
        const solidMap = new Map((currentDoc.solids3d || []).map((s) => [s.id, s]));
        const operands = Array.from(selectedSolidIds)
          .map((id) => solidMap.get(id))
          .filter((s): s is Solid3DEntity => Boolean(s && !s.locked));
        if (operands.length < 2) {
          appendLog(`${cmdId}: Select 2 or more unlocked 3D solids first (Shift+Click in 3D Viewport or Explorer).`, 'error');
          return;
        }
        const op = cmdId === 'UNION' ? 'union' : cmdId === 'SUBTRACT' ? 'subtract' : 'intersect';
        const result = performBooleanCsgOnSolids(op, operands, createId('solid3d'));
        if (!result) {
          appendLog(`${cmdId}: Boolean CSG operation produced an empty mesh.`, 'error');
          return;
        }
        const operandIds = new Set(operands.map((o) => o.id));
        updateDocument(
          (prev) => ({
            ...prev,
            solids3d: [...(prev.solids3d || []).filter((s) => !operandIds.has(s.id)), result],
          }),
          true
        );
        setSelectedSolidIds(new Set([result.id]));
        appendLog(`${cmdId}: Combined ${operands.length} 3D solids into "${result.name}".`, 'command');
        return;
      }

      if (cmdId === 'SHELL') {
        const targets = (currentDoc.solids3d || []).filter((s) => selectedSolidIds.has(s.id) && !s.locked);
        if (targets.length === 0) {
          appendLog('SHELL: Select 1 or more unlocked 3D solids first.', 'error');
          return;
        }
        const thick = launchOpts?.numericParam || 1.5;
        updateDocument(
          (prev) => ({
            ...prev,
            solids3d: (prev.solids3d || []).map((s) =>
              selectedSolidIds.has(s.id) && !s.locked
                ? {
                    ...s,
                    params: {
                      ...s.params,
                      hollowShell: !s.params.hollowShell,
                      wallThickness: s.params.wallThickness ?? thick,
                    },
                  }
                : s
            ),
          }),
          true
        );
        appendLog(`SHELL: Toggled thin-wall hollow shell on ${targets.length} 3D solid(s).`, 'command');
        return;
      }

      if (cmdId === '3DMOVE' || cmdId === '3DROTATE' || cmdId === '3DSCALE') {
        const nextTool = cmdId === '3DMOVE' ? 'translate' : cmdId === '3DROTATE' ? 'rotate' : 'scale';
        setTransform3dMode(nextTool);
        if (moduleMode === '2d') changeModuleMode('3d');
        appendLog(`${cmdId}: 3D Gizmo set to ${nextTool.toUpperCase()} mode.`, 'command');
        return;
      }

      if (cmdId === '3DARRAY') {
        const targets = (currentDoc.solids3d || []).filter((s) => selectedSolidIds.has(s.id));
        if (targets.length === 0) {
          appendLog('3DARRAY: Select 1 or more 3D solids first.', 'error');
          return;
        }
        const clones: Solid3DEntity[] = [];
        for (const base of targets) {
          const metrics = computeSolidGeometricMetrics(base);
          const dx = Math.max(12, metrics.widthX * 1.45);
          const dy = Math.max(12, metrics.depthY * 1.45);
          for (let ix = 0; ix < 2; ix++) {
            for (let iy = 0; iy < 2; iy++) {
              if (ix === 0 && iy === 0) continue;
              clones.push({
                ...base,
                id: createId('solid3d'),
                name: `${base.name} [${ix + 1},${iy + 1}]`,
                position: {
                  x: base.position.x + ix * dx,
                  y: base.position.y + iy * dy,
                  z: base.position.z,
                },
                params: { ...base.params },
              });
            }
          }
        }
        updateDocument((prev) => ({ ...prev, solids3d: [...(prev.solids3d || []), ...clones] }), true);
        setSelectedSolidIds(new Set([...targets.map((t) => t.id), ...clones.map((c) => c.id)]));
        if (moduleMode === '2d') changeModuleMode('3d');
        appendLog(`3DARRAY: Generated ${clones.length} rectangular 3D array instance(s).`, 'command');
        return;
      }

      if (cmdId === '3DMIRROR') {
        const targets = (currentDoc.solids3d || []).filter((s) => selectedSolidIds.has(s.id));
        if (targets.length === 0) {
          appendLog('3DMIRROR: Select 1 or more 3D solids first.', 'error');
          return;
        }
        const mirrored: Solid3DEntity[] = targets.map((base) => ({
          ...base,
          id: createId('solid3d'),
          name: `${base.name} (Mirrored)`,
          position: { x: -base.position.x, y: base.position.y, z: base.position.z },
          rotation: { x: base.rotation.x, y: -base.rotation.y, z: -base.rotation.z },
          params: { ...base.params },
        }));
        updateDocument((prev) => ({ ...prev, solids3d: [...(prev.solids3d || []), ...mirrored] }), true);
        setSelectedSolidIds(new Set(mirrored.map((m) => m.id)));
        if (moduleMode === '2d') changeModuleMode('3d');
        appendLog(`3DMIRROR: Mirrored ${mirrored.length} 3D solid(s) across X=0 plane.`, 'command');
        return;
      }

      if (cmdId === '3DORBIT') {
        if (moduleMode === '2d') changeModuleMode('3d');
        appendLog('3DORBIT: Interactive 3D orbit active (Drag to orbit, Right-drag to pan, Wheel to zoom).', 'command');
        return;
      }

      if (cmdId === 'VPOINT3D') {
        if (moduleMode === '2d') changeModuleMode('3d');
        requestView3dPreset('sw_iso');
        appendLog('VPOINT3D: Applied SW Isometric 3D viewpoint.', 'command');
        return;
      }

      if (cmdId === 'SECTIONPLANE') {
        const curSec = currentDoc.settings.sectionPlane3d || { enabled: false, axis: 'z', offset: 0, flipped: false };
        const nextEnabled = !curSec.enabled;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              sectionPlane3d: { ...curSec, enabled: nextEnabled },
            },
          }),
          false
        );
        if (nextEnabled && moduleMode === '2d') changeModuleMode('3d');
        appendLog(`SECTIONPLANE: Live 3D section clipping ${nextEnabled ? 'ENABLED' : 'DISABLED'}.`, 'command');
        return;
      }

      if (cmdId === 'STLOUT' || cmdId === 'OBJOUT') {
        const visSolids = (currentDoc.solids3d || []).filter((s) => s.visible !== false);
        if (visSolids.length === 0) {
          showSaveToast(`No visible 3D solids to export. Create 3D solids or run 3DPLAN first.`, 'error');
          appendLog(`${cmdId}: No visible 3D solids found in document.`, 'error');
          return;
        }
        const stem = currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing';
        const fmt = cmdId === 'STLOUT' ? 'stl' : 'obj';
        const suggested = normalizeSaveFilename(stem, fmt);
        void saveLocalFileWithPicker(suggested, fmt, () => {
          if (fmt === 'stl') {
            return { text: exportSolidsToStl(visSolids, stem), mimeType: 'model/stl' };
          }
          return { text: exportSolidsToObj(visSolids), mimeType: 'text/plain' };
        }).then((res) => {
          if (res.status === 'canceled') {
            appendLog(`${cmdId}: Export cancelled.`, 'info');
          } else if (res.status === 'error') {
            showSaveToast(res.error, 'error');
            appendLog(`${cmdId} failed: ${res.error}`, 'error');
          } else {
            showSaveToast(`Exported ${visSolids.length} 3D solid(s) to "${res.fileName}".`, 'success');
            appendLog(`${cmdId}: Exported "${res.fileName}" (${visSolids.length} 3D solid(s)).`, 'info');
          }
        });
        return;
      }

      const pickFirstEnabled = currentDoc.settings.pickFirst !== false;

      // Immediate commands (no multi-step canvas state needed)
      if (cmdId === 'SELECT') {
        setLastCommandId('SELECT');
        setActiveCommand({
          id: 'SELECT',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: Array.from(selectedIdsRef.current),
          numericParam: 0,
          numericParam2: 0,
          textParam: 'add',
          targetEntityIds: [],
          selectRemoveMode: false,
          subSelectMode: null,
          selectionUndoStack: [],
        });
        appendLog('SELECT: Select objects (click, Window/Crossing/Lasso, or type W/C/F/WP/CP/R/A/ALL/P/L):', 'command');
        return;
      }
      if (cmdId === 'FILTER') {
        setActiveModal('filter');
        return;
      }
      if (cmdId === 'DESELECT') {
        if (selectedIdsRef.current.size > 0) {
          previousSelectionIdsRef.current = new Set(selectedIdsRef.current);
        }
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
        if (selectedViewportIdRef.current) {
          selectedViewportIdRef.current = null;
          setSelectedViewportId(null);
        }
        appendLog('DESELECT: Cleared active selection set.', 'command');
        return;
      }
      if (cmdId === 'PICKFIRST') {
        const nextVal = currentDoc.settings.pickFirst === false;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, pickFirst: nextVal },
          }),
          false
        );
        appendLog(`PICKFIRST: Noun/Verb pre-selection ${nextVal ? 'ON (1)' : 'OFF (0)'}.`, 'command');
        return;
      }
      if (cmdId === 'PICKADD') {
        const cur = resolvePickAddMode(currentDoc, multiSelectMode);
        const nextVal: PickAddMode = cur === 0 ? 2 : 0;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, pickAdd: nextVal },
          }),
          false
        );
        setMultiSelectMode(nextVal !== 0);
        appendLog(
          `PICKADD: ${nextVal === 2 ? 'ON (2 — cumulative click selection)' : 'OFF (0 — Shift-to-add mode)'}.`,
          'command'
        );
        return;
      }
      if (cmdId === 'ISOLATEOBJECTS') {
        const keepIds = selectedIdsRef.current;
        if (keepIds.size === 0) {
          appendLog('ISOLATEOBJECTS: Select one or more objects first.', 'error');
          return;
        }
        const nextHidden = new Set<string>(isolatedHiddenIdsRef.current);
        let newlyHidden = 0;
        for (const e of spaceEnts) {
          if (!keepIds.has(e.id)) {
            if (!nextHidden.has(e.id)) newlyHidden++;
            nextHidden.add(e.id);
          } else {
            nextHidden.delete(e.id);
          }
        }
        setIsolatedHiddenIds(nextHidden);
        appendLog(
          `ISOLATEOBJECTS: Isolated ${keepIds.size} object(s); hid ${newlyHidden} other object(s) (${nextHidden.size} hidden total).`,
          'command'
        );
        return;
      }
      if (cmdId === 'HIDEOBJECTS') {
        const hideSet = selectedIdsRef.current;
        if (hideSet.size === 0) {
          appendLog('HIDEOBJECTS: Select one or more objects to hide first.', 'error');
          return;
        }
        const nextHidden = new Set<string>(isolatedHiddenIdsRef.current);
        hideSet.forEach((id) => nextHidden.add(id));
        setIsolatedHiddenIds(nextHidden);
        previousSelectionIdsRef.current = new Set(hideSet);
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
        appendLog(
          `HIDEOBJECTS: Temporarily hid ${hideSet.size} object(s) (${nextHidden.size} hidden total).`,
          'command'
        );
        return;
      }
      if (cmdId === 'UNISOLATEOBJECTS') {
        const count = isolatedHiddenIdsRef.current.size;
        setIsolatedHiddenIds(new Set());
        appendLog(
          count > 0
            ? `UNISOLATEOBJECTS: Restored ${count} hidden/isolated object(s).`
            : 'UNISOLATEOBJECTS: No hidden objects to restore.',
          'command'
        );
        return;
      }
      if (cmdId === 'SELECTALL') {
        const next = new Set(visibleEntities.map((e) => e.id));
        selectedIdsRef.current = next;
        setSelectedIds(next);
        appendLog(`SELECTALL: Selected ${next.size} visible object(s).`, 'command');
        return;
      }
      if (cmdId === 'INVERTSELECT') {
        const next = new Set<string>();
        for (const ent of visibleEntities) {
          if (!selectedIdsRef.current.has(ent.id)) next.add(ent.id);
        }
        selectedIdsRef.current = next;
        setSelectedIds(next);
        appendLog(`INVERT: Selected ${next.size} object(s).`, 'command');
        return;
      }
      if (cmdId === 'SELECTPREV') {
        const validIds = new Set(visibleEntities.map((e) => e.id));
        const restored = new Set(Array.from(previousSelectionIdsRef.current).filter((id) => validIds.has(id)));
        if (restored.size === 0) {
          appendLog('SELECTPREV: No previous selection set available in current space.', 'info');
          return;
        }
        selectedIdsRef.current = restored;
        setSelectedIds(restored);
        appendLog(`SELECTPREV: Restored ${restored.size} previously selected object(s).`, 'command');
        return;
      }
      if (cmdId === 'QSELECT') {
        setActiveModal('qselect');
        return;
      }
      if (cmdId === 'LASSO') {
        const nextVal = !currentDoc.settings.lassoSelect;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, lassoSelect: nextVal },
          }),
          false
        );
        appendLog(
          `LASSO: Press-and-drag freehand Lasso selection ${nextVal ? 'ON' : 'OFF'} (or press Space while dragging to flip Box/Lasso).`,
          'command'
        );
        return;
      }
      if (cmdId === 'SCYCLE') {
        const nextVal = currentDoc.settings.selectionCycling === false;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, selectionCycling: nextVal },
          }),
          false
        );
        appendLog(`SCYCLE: Selection Cycling overlapping picker ${nextVal ? 'ON' : 'OFF'}.`, 'command');
        return;
      }
      if (cmdId === 'SELECTSIMILAR') {
        if (pickFirstEnabled && selectedIds.size > 0) {
          const seed = visibleEntities.filter((e) => selectedIds.has(e.id));
          const matched = matchSimilarEntities(
            seed,
            visibleEntities,
            currentDoc.settings.selectSimilarSettings,
            currentDoc.layers
          );
          const next = expandSelectionIdsWithGroups(
            matched.map((e) => e.id),
            currentDoc.groups,
            currentDoc.settings.pickStyleGroup !== false
          );
          selectedIdsRef.current = next;
          setSelectedIds(next);
          appendLog(`SELECTSIMILAR: Selected ${next.size} similar object(s).`, 'command');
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
        appendLog('SELECTSIMILAR: Click any object to select all matching objects.', 'command');
        return;
      }
      if (cmdId === 'AREA' && pickFirstEnabled && selectedIds.size > 0) {
        const chosen = spaceEnts.filter((e) => selectedIds.has(e.id));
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
          openSeparatePanel('panel_properties');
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
        openSeparatePanel('panel_layers');
        return;
      }
      if (cmdId === 'PROPERTIES') {
        setRightTab('properties');
        setShowRightPanels(true);
        openSeparatePanel('panel_properties');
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
      if (cmdId === 'PAGESETUP') {
        setActiveModal('pagesetup');
        return;
      }
      if (cmdId === 'NEWLAYOUT') {
        handleLayoutRibbonAction({ type: 'new_layout' });
        return;
      }
      if (cmdId === 'VPCLIP') {
        handleLayoutRibbonAction({ type: 'clip_viewport' });
        return;
      }
      if (cmdId === 'VPLOCK') {
        handleLayoutRibbonAction({ type: 'lock_viewport', mode: 'toggle' });
        return;
      }
      if (cmdId === 'NORTHARROW') {
        handleLayoutRibbonAction({ type: 'insert_north_arrow', style: 'classic' });
        return;
      }
      if (cmdId === 'SCALEBAR') {
        handleLayoutRibbonAction({ type: 'insert_scale_bar', style: 'metric_alt' });
        return;
      }
      if (cmdId === 'LEGEND') {
        handleLayoutRibbonAction({ type: 'insert_legend', mode: 'layers' });
        return;
      }
      if (cmdId === 'VIEWBASE') {
        handleLayoutRibbonAction({ type: 'create_view', kind: 'base' });
        return;
      }
      if (cmdId === 'VIEWPROJ') {
        handleLayoutRibbonAction({ type: 'create_view', kind: 'projected' });
        return;
      }
      if (cmdId === 'VIEWSECTION') {
        handleLayoutRibbonAction({ type: 'create_view', kind: 'section' });
        return;
      }
      if (cmdId === 'VIEWDETAIL') {
        handleLayoutRibbonAction({ type: 'create_view', kind: 'detail' });
        return;
      }
      if (cmdId === 'VIEWUPDATE') {
        handleLayoutRibbonAction({ type: 'update_views' });
        return;
      }
      if (cmdId === 'OPTIONS') {
        setActiveModal('settings');
        return;
      }
      if (cmdId === 'WSSAVE') {
        setActiveModal('workspace_save_as');
        return;
      }
      if (cmdId === 'WSSETTINGS') {
        setActiveModal('workspace_settings');
        return;
      }
      if (cmdId === 'CUI') {
        openCustomizeToolbar('draw');
        return;
      }
      if (cmdId === 'STYLE') { openSystemModal('style'); return; }
      if (cmdId === 'LTYPE') { openSystemModal('ltype'); return; }
      if (cmdId === 'LWEIGHT') { openSystemModal('lweight'); return; }
      if (cmdId === 'LAYERSTATE') { openSystemModal('layerstate'); return; }
      if (cmdId === 'COLOR') { openSystemModal('color'); return; }
      if (cmdId === 'CETRANSPARENCY') { openSystemModal('transparency'); return; }
      if (cmdId === 'SCALELISTEDIT') { openSystemModal('scalelist'); return; }
      if (cmdId === 'TABLESTYLE') { openSystemModal('tablestyle'); return; }
      if (cmdId === 'PLOTSTYLE') { openSystemModal('plotstyle'); return; }
      if (cmdId === 'DDPTYPE') { openSystemModal('ddptype'); return; }
      if (cmdId === 'MLSTYLE') { openSystemModal('mlstyle'); return; }
      if (cmdId === 'THICKNESS') { openSystemModal('thickness'); return; }
      if (cmdId === 'LIMITS') { openSystemModal('limits'); return; }
      if (cmdId === 'RENAME') { openSystemModal('rename'); return; }
      if (
        cmdId === 'LAYISO' ||
        cmdId === 'LAYUNISO' ||
        cmdId === 'LAYFRZ' ||
        cmdId === 'LAYOFF' ||
        cmdId === 'LAYON' ||
        cmdId === 'LAYTHW' ||
        cmdId === 'LAYLCK' ||
        cmdId === 'LAYULK' ||
        cmdId === 'LAYMCUR' ||
        cmdId === 'LAYCUR' ||
        cmdId === 'LAYERP'
      ) {
        const res = applyLayerToolOperation(
          docRef.current,
          cmdId.toLowerCase() as LayerToolOp,
          selectedIds
        );
        if (res.ok) {
          updateDocument(() => res.doc, true);
          showSaveToast(res.message, 'success');
          appendLog(res.message, 'info');
          scheduleCanvasRenderRef.current?.();
        } else {
          showSaveToast(res.message, 'error');
          appendLog(res.message, 'error');
        }
        setLastCommandId(cmdId);
        return;
      }
      if (cmdId === 'BEDIT') { openSystemModal('bedit'); return; }
      if (cmdId === 'WBLOCK') { openSystemModal('wblock'); return; }
      if (cmdId === 'MLEADERSTYLE') { openSystemModal('mleaderstyle'); return; }
      if (cmdId === 'GROUP') { openSystemModal('group'); return; }
      if (cmdId === 'XREF' || cmdId === 'ATTACH') { openSystemModal('xref'); return; }
      if (cmdId === 'DWGATTACH') { triggerInsertAssetPickerRef.current?.('dwgattach'); return; }
      if (cmdId === 'DWFATTACH') { triggerInsertAssetPickerRef.current?.('dwfattach'); return; }
      if (cmdId === 'DGNATTACH') { triggerInsertAssetPickerRef.current?.('dgnattach'); return; }
      if (cmdId === 'PDFATTACH') { triggerInsertAssetPickerRef.current?.('pdfattach'); return; }
      if (cmdId === 'IMAGEATTACH') { triggerInsertAssetPickerRef.current?.('imageattach'); return; }
      if (cmdId === '3DSIN') { triggerInsertAssetPickerRef.current?.('3dsin'); return; }
      if (cmdId === 'ACISIN') { triggerInsertAssetPickerRef.current?.('acisin'); return; }
      if (cmdId === 'DXBIN') { triggerInsertAssetPickerRef.current?.('dxbin'); return; }
      if (cmdId === 'WMFIN') { triggerInsertAssetPickerRef.current?.('wmfin'); return; }
      if (cmdId === 'FIELD') { openSystemModal('field'); return; }
      if (cmdId === 'INSERTOBJ') { openSystemModal('ole_links'); return; }
      if (cmdId === 'HYPERLINK') { openSystemModal('hyperlink'); return; }
      if (cmdId === 'VISUALSTYLES') { openSystemModal('visualstyles'); return; }
      if (cmdId === 'CANNOSCALE') { openSystemModal('cannoscale'); return; }
      if (cmdId === 'VIEW') { openSystemModal('view'); return; }
      if (cmdId === 'PASTESPEC') { openSystemModal('paste_special'); return; }
      if (cmdId === 'OLELINKS') { openSystemModal('ole_links'); return; }
      if (cmdId === 'SPELL') { openSystemModal('spell'); return; }
      if (cmdId === 'LIST') { openSystemModal('inquiry_list'); return; }
      if (cmdId === 'MASSPROP') { openSystemModal('inquiry_massprop'); return; }
      if (cmdId === 'TIME') { openSystemModal('inquiry_time'); return; }
      if (cmdId === 'STATUS') { openSystemModal('inquiry_status'); return; }
      if (cmdId === 'SETVAR') { openSystemModal('setvar'); return; }
      if (cmdId === 'QUICKCALC') { openSystemModal('quickcalc'); return; }
      if (cmdId === 'DATAEXTRACTION') { openSystemModal('dataextraction'); return; }
      if (cmdId === 'DATALINK') { openSystemModal('datalink'); return; }
      if (cmdId === 'DATALINKUPDATE') {
        const res = syncDataLinksInDocument(currentDoc);
        updateDocument(() => res.doc, true);
        showSaveToast(
          res.syncedCount > 0
            ? `Updated ${res.syncedCount} Data Link(s).`
            : 'No linked tables found in drawing.',
          res.syncedCount > 0 ? 'success' : 'error'
        );
        appendLog(`DATALINKUPDATE: Updated ${res.syncedCount} data link(s).`, 'command');
        return;
      }
      if (cmdId === 'UPDATEFIELD') {
        const res = updateDocumentFields(currentDoc);
        updateDocument(() => res.doc, true);
        showSaveToast(`Updated ${res.updatedCount} field(s) across drawing.`, 'success');
        appendLog(`UPDATEFIELD: Evaluated and refreshed ${res.updatedCount} dynamic field(s).`, 'command');
        return;
      }
      if (cmdId === 'DRAWORDER') {
        setLastCommandId('DRAWORDER');
        setActiveCommand({
          id: 'DRAWORDER',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: Array.from(selectedIdsRef.current),
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('DRAWORDER: Choose Front (F), Back (B), Above (A), Under (U), Text Front (T), or Hatch Back (H).', 'command');
        return;
      }
      if (cmdId === 'REFEDIT') {
        const sid = selectedIdsRef.current.size === 1 ? Array.from(selectedIdsRef.current)[0] : null;
        const selEnt = sid ? spaceEnts.find((e) => e.id === sid) : undefined;
        if (selEnt?.type === 'blockref') {
          openSystemModal('bedit', { blockName: selEnt.blockName });
          return;
        }
        setLastCommandId('REFEDIT');
        setActiveCommand({
          id: 'REFEDIT',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('REFEDIT: Click a Block Reference on canvas to edit in-place.', 'command');
        return;
      }
      if (cmdId === 'ACTRECORD') {
        if (!actionRecordingRef.current) {
          setRecordedSteps([]);
          setActionRecording(true);
          showSaveToast('Action Recorder active — run commands, then click Stop.', 'success');
          appendLog('ACTRECORD: Recording started.', 'command');
        } else {
          openSystemModal('actionrecorder');
        }
        return;
      }
      if (cmdId === 'ACTSTOP') {
        if (actionRecordingRef.current || recordedSteps.length > 0) {
          setActionRecording(false);
          if (recordedSteps.length > 0) {
            const nextName = `Macro_${(currentDoc.actionMacros?.length || 0) + 1}`;
            updateDocument(
              (prev) => ({
                ...prev,
                actionMacros: [
                  ...(prev.actionMacros || []),
                  {
                    id: createId('mac'),
                    name: nextName,
                    createdAt: new Date().toISOString(),
                    steps: recordedSteps,
                  },
                ],
              }),
              true
            );
            showSaveToast(`Saved Action Macro "${nextName}" (${recordedSteps.length} steps).`, 'success');
            appendLog(`ACTSTOP: Saved Action Macro "${nextName}" (${recordedSteps.length} step(s)).`, 'command');
          } else {
            appendLog('ACTSTOP: Recording stopped (no commands captured).', 'info');
          }
        } else {
          openSystemModal('actionrecorder');
        }
        return;
      }
      if (cmdId === 'ACTPLAY') { openSystemModal('actionrecorder'); return; }
      if (cmdId === 'APPLOAD') { openSystemModal('appload'); return; }
      if (cmdId === 'SCRIPT') { openSystemModal('script_runner'); return; }
      if (cmdId === 'VBARUN' || cmdId === 'VBAIDE') { openSystemModal('macro_ide'); return; }
      if (cmdId === 'VLISP') { openSystemModal('vlisp'); return; }
      if (cmdId === 'IMAGEADJUST') { openSystemModal('xref'); return; }
      if (cmdId === 'IMAGEQUALITY') {
        const nextQual = currentDoc.settings.imageQuality === 'draft' ? 'high' : 'draft';
        updateDocument(
          (prev) => ({ ...prev, settings: { ...prev.settings, imageQuality: nextQual } }),
          false
        );
        scheduleCanvasRenderRef.current?.();
        showSaveToast(`Image display quality: ${nextQual.toUpperCase()}.`, 'success');
        appendLog(`IMAGEQUALITY: Set raster image quality to ${nextQual.toUpperCase()}.`, 'command');
        return;
      }
      if (cmdId === 'IMAGEFRAME') {
        const curFrame = currentDoc.settings.imageFrameMode ?? 1;
        const nextFrame: 0 | 1 | 2 = curFrame === 1 ? 2 : curFrame === 2 ? 0 : 1;
        updateDocument(
          (prev) => ({ ...prev, settings: { ...prev.settings, imageFrameMode: nextFrame } }),
          false
        );
        scheduleCanvasRenderRef.current?.();
        const desc = nextFrame === 0 ? '0 (Hidden)' : nextFrame === 2 ? '2 (Display Only)' : '1 (Display & Plot)';
        showSaveToast(`IMAGEFRAME: ${desc}.`, 'success');
        appendLog(`IMAGEFRAME: Set to ${desc}.`, 'command');
        return;
      }
      if (cmdId === 'UCS') {
        setLastCommandId('UCS');
        setActiveCommand({
          id: 'UCS',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('UCS: Click new origin point on canvas, or choose World (W) / Rotate +90° (Z).', 'command');
        return;
      }
      if (cmdId === 'UCSMAN') { openSystemModal('ucsman'); return; }
      if (cmdId === 'GEOGRAPHICLOCATION') { openSystemModal('geo'); return; }
      if (cmdId === 'STANDARDS') { openSystemModal('cadstandards'); return; }
      if (cmdId === 'CHECKSTANDARDS') { openSystemModal('checkstandards'); return; }
      if (cmdId === 'LAYTRANS') { openSystemModal('laytrans'); return; }
      if (cmdId === 'LAYOUTWIZARD') { openSystemModal('layout_wizard'); return; }
      if (cmdId === 'DSETTINGS') { openSystemModal('dsettings'); return; }
      if (cmdId === 'ALIASEDIT') { openSystemModal('alias_edit'); return; }
      if (cmdId === 'TABLET') {
        const nextTab = !currentDoc.settings.tabletMode;
        updateDocument(
          (prev) => ({ ...prev, settings: { ...prev.settings, tabletMode: nextTab } }),
          false
        );
        showSaveToast(`Tablet Digitizer Mode: ${nextTab ? 'ON' : 'OFF'}.`, 'success');
        appendLog(`TABLET: Mode switched ${nextTab ? 'ON' : 'OFF'}.`, 'command');
        return;
      }
      if (cmdId === 'PARAMETERS') { openSystemModal('parameters'); return; }
      if (cmdId === 'COGOIMPORT') { openSystemModal('civil_cogo'); return; }
      if (cmdId === 'CIVILALIGNMENT') { openSystemModal('civil_alignment'); return; }
      if (cmdId === 'CIVILPROFILE') { openSystemModal('civil_profile'); return; }
      if (cmdId === 'WORKSPACE_WORLD3D') {
        applyWorkspaceProfileById('world3d');
        setPanelDockConfig((prev) => ({ ...prev, visible: true, collapsed: false, activeTab: 'civil3d' }));
        openSeparatePanel('panel_civil_3d');
        showSaveToast('Activated 3D World (Civil 3D) Workspace.', 'success');
        setLastCommandId('WORKSPACE_WORLD3D');
        return;
      }
      if (cmdId === 'SAMPLE_WORLD3D') {
        if (workspacePresetRef.current !== 'world3d' && workspaceSystemRef.current.activeWorkspaceId !== 'world3d') {
          applyWorkspaceProfileById('world3d');
        }
        const nextDoc = buildSampleCivil3dWorldDocument(currentDoc);
        updateDocument(() => nextDoc, true);
        changeModuleMode('3d');
        requestView3dPreset('sw_iso');
        showSaveToast('Loaded Civil 3D TIN Terrain, Railway Corridor & Viaduct Piers.', 'success');
        appendLog('SAMPLE_WORLD3D: Built 81 COGO survey points, TIN terrain, swept railway corridor, and 3 viaduct piers.', 'command');
        setLastCommandId('SAMPLE_WORLD3D');
        return;
      }
      if (cmdId === 'TIN_SURFACE') {
        if ((currentDoc.cogoPoints?.length || 0) < 3) {
          setPanelDockConfig((prev) => ({ ...prev, visible: true, collapsed: false, activeTab: 'civil3d' }));
          openSeparatePanel('panel_civil_3d');
          appendLog('TIN_SURFACE: At least 3 COGO points needed. Import CSV or click "3D Site" for sample terrain.', 'info');
          openSystemModal('civil_cogo');
          return;
        }
        const curCivil = resolveCivil3DSettings(currentDoc);
        const nextShow = !curCivil.showTerrainSurface;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              civil3dWorld: { ...resolveCivil3DSettings(prev), showTerrainSurface: nextShow },
            },
          }),
          false
        );
        if (nextShow && moduleMode === '2d') changeModuleMode('3d');
        appendLog(`TIN_SURFACE: 3D Terrain surface ${nextShow ? 'ENABLED' : 'HIDDEN'}.`, 'command');
        setLastCommandId('TIN_SURFACE');
        return;
      }
      if (cmdId === 'CORRIDOR_3D') {
        if ((currentDoc.civilAlignments?.length || 0) === 0) {
          setPanelDockConfig((prev) => ({ ...prev, visible: true, collapsed: false, activeTab: 'civil3d' }));
          openSeparatePanel('panel_civil_3d');
          appendLog('CORRIDOR_3D: No alignments found — create a Horizontal Alignment first.', 'info');
          openSystemModal('civil_alignment');
          return;
        }
        const curCivil = resolveCivil3DSettings(currentDoc);
        const nextShow = !curCivil.showCorridor3d;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              civil3dWorld: { ...resolveCivil3DSettings(prev), showCorridor3d: nextShow },
            },
          }),
          false
        );
        if (nextShow && moduleMode === '2d') changeModuleMode('3d');
        appendLog(`CORRIDOR_3D: 3D Railway/Road Corridor mesh ${nextShow ? 'ENABLED' : 'HIDDEN'}.`, 'command');
        setLastCommandId('CORRIDOR_3D');
        return;
      }
      if (cmdId === 'PUBLISH') { openSystemModal('publish'); return; }
      if (cmdId === 'CLOUDSYNC') { openSystemModal('cloud_sync'); return; }
      if (cmdId === 'TCOUNT') { openSystemModal('tcount'); return; }
      if (cmdId === 'XLIST') { setExpressModal('express_xlist'); setLastCommandId('XLIST'); return; }
      if (cmdId === 'ATTOUT' || cmdId === 'ATTIN') { setExpressModal('express_attinout'); setLastCommandId(cmdId); return; }
      if (cmdId === 'BLOCKREPLACE') { setExpressModal('express_blockreplace'); setLastCommandId('BLOCKREPLACE'); return; }
      if (cmdId === 'TCASE') { setExpressModal('express_tcase'); setLastCommandId('TCASE'); return; }
      if (cmdId === 'TCIRCLE') { setExpressModal('express_tcircle'); setLastCommandId('TCIRCLE'); return; }
      if (cmdId === 'SHOWURLS') { setExpressModal('express_showurls'); setLastCommandId('SHOWURLS'); return; }
      if (cmdId === 'ABOUTEXPRESS') { setExpressModal('express_about'); setLastCommandId('ABOUTEXPRESS'); return; }
      if (cmdId === 'TJUST') {
        const order: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
        const firstText = currentDoc.entities.find(
          (e): e is TextEntity => e.type === 'text' && (selectedIds.size === 0 || selectedIds.has(e.id))
        );
        const curIdx = firstText ? order.indexOf((firstText.align as 'left' | 'center' | 'right') || 'left') : -1;
        const nextAlign = order[(curIdx + 1) % order.length];
        const res = justifyTextEntities(currentDoc, selectedIds, nextAlign);
        if (res.changedCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`TJUST: Aligned ${res.changedCount} text object(s) to ${nextAlign}.`, 'success');
          appendLog(`TJUST: Aligned ${res.changedCount} text object(s) to ${nextAlign}.`, 'info');
        } else {
          appendLog('TJUST: No text objects available to justify.', 'info');
        }
        setLastCommandId('TJUST');
        return;
      }
      if (cmdId === 'TORIENT') {
        const res = orientTextEntities(currentDoc, selectedIds, { mode: 'readable' });
        if (res.changedCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`TORIENT: Rotated ${res.changedCount} text object(s) upright.`, 'success');
          appendLog(`TORIENT: Rotated ${res.changedCount} text object(s) upright.`, 'info');
        } else {
          appendLog('TORIENT: All target text objects are already readable upright.', 'info');
        }
        setLastCommandId('TORIENT');
        return;
      }
      if (cmdId === 'TXT2MTXT') {
        const res = convertTextsToMText(currentDoc, selectedIds);
        if (res.mergedCount > 0 && res.newId) {
          updateDocument(() => res.doc, true);
          setSelectedIds(new Set([res.newId]));
          showSaveToast(`TXT2MTXT: Combined ${res.mergedCount} text object(s) into MText.`, 'success');
          appendLog(`TXT2MTXT: Combined ${res.mergedCount} text object(s) into MText.`, 'info');
        } else {
          showSaveToast('TXT2MTXT: Select one or more text objects first.', 'error');
          appendLog('TXT2MTXT: Select one or more text objects first.', 'info');
        }
        setLastCommandId('TXT2MTXT');
        return;
      }
      if (cmdId === 'TEXTMASK') {
        const res = maskTextEntities(currentDoc, selectedIds);
        if (res.maskedCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`TEXTMASK: Added background mask behind ${res.maskedCount} text object(s).`, 'success');
          appendLog(`TEXTMASK: Added wipeout mask behind ${res.maskedCount} text object(s).`, 'info');
        } else {
          appendLog('TEXTMASK: No text objects found to mask.', 'info');
        }
        setLastCommandId('TEXTMASK');
        return;
      }
      if (cmdId === 'TEXTUNMASK') {
        const res = unmaskTextEntities(currentDoc, selectedIds);
        if (res.removedCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`TEXTUNMASK: Removed ${res.removedCount} text mask(s).`, 'success');
          appendLog(`TEXTUNMASK: Removed ${res.removedCount} text mask(s).`, 'info');
        } else {
          appendLog('TEXTUNMASK: No text masks found to remove.', 'info');
        }
        setLastCommandId('TEXTUNMASK');
        return;
      }
      if (cmdId === 'VPSYNC') {
        const res = synchronizeLayoutViewports(currentDoc);
        if (res.syncedCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`VPSYNC: Synchronized ${res.syncedCount} viewport(s) to master scale.`, 'success');
          appendLog(`VPSYNC: Synchronized ${res.syncedCount} viewport(s) to master scale.`, 'info');
        } else {
          appendLog('VPSYNC: Switch to a layout with 2+ unlocked viewports to synchronize.', 'info');
        }
        setLastCommandId('VPSYNC');
        return;
      }
      if (cmdId === 'VPSCALE') {
        const layout = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId);
        if (!layout || layout.isModel) {
          appendLog('VPSCALE: Switch to a paper layout tab to list viewport scales.', 'info');
          showSaveToast('Switch to a paper layout tab to inspect viewport scale.', 'error');
        } else if (layout.viewports.length === 0) {
          appendLog('VPSCALE: No viewports on active layout.', 'info');
        } else {
          const summary = layout.viewports
            .map((vp, idx) => `${vp.name || `VP${idx + 1}`}=${formatViewportScaleLabel(vp.modelScale)}`)
            .join(', ');
          appendLog(`VPSCALE (${layout.name}): ${summary}`, 'info');
          showSaveToast(`VPSCALE: ${summary}`, 'success');
        }
        setLastCommandId('VPSCALE');
        return;
      }
      if (cmdId === 'LAYOUTMERGE') {
        const res = mergePaperLayoutsIntoActive(currentDoc);
        if (res.mergedLayouts > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`LAYOUTMERGE: Merged ${res.mergedLayouts} layout(s) (${res.copiedViewports} viewport(s)).`, 'success');
          appendLog(`LAYOUTMERGE: Merged ${res.mergedLayouts} layout(s) into active layout.`, 'info');
        } else {
          appendLog('LAYOUTMERGE: Need at least two paper layouts with an active paper layout.', 'info');
        }
        setLastCommandId('LAYOUTMERGE');
        return;
      }
      if (cmdId === 'DIMREASSOC') {
        const res = resetDimTextOverrides(currentDoc, selectedIds);
        if (res.resetCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`DIMREASSOC: Reset ${res.resetCount} dimension text override(s).`, 'success');
          appendLog(`DIMREASSOC: Reset ${res.resetCount} dimension text override(s).`, 'info');
        } else {
          appendLog('DIMREASSOC: No dimension text overrides found to reset.', 'info');
        }
        setLastCommandId('DIMREASSOC');
        return;
      }
      if (cmdId === 'GETSEL') {
        if (selectedIds.size === 0) {
          appendLog('GETSEL: Select a seed object first.', 'info');
          showSaveToast('Select a seed object first for GETSEL.', 'error');
        } else {
          const next = getSelectionBySeed(currentDoc, selectedIds);
          setSelectedIds(next);
          appendLog(`GETSEL: Selected ${next.size} matching object(s) by layer and type.`, 'info');
          showSaveToast(`GETSEL: Selected ${next.size} matching object(s).`, 'success');
        }
        setLastCommandId('GETSEL');
        return;
      }
      if (cmdId === 'FASTSEL') {
        if (selectedIds.size === 0) {
          appendLog('FASTSEL: Select a seed object first.', 'info');
          showSaveToast('Select a seed object first for FASTSEL.', 'error');
        } else {
          const next = fastSelectConnected(currentDoc, selectedIds);
          setSelectedIds(next);
          appendLog(`FASTSEL: Selected ${next.size} connected/touching object(s).`, 'info');
          showSaveToast(`FASTSEL: Selected ${next.size} connected object(s).`, 'success');
        }
        setLastCommandId('FASTSEL');
        return;
      }
      if (cmdId === 'DIMEX') {
        const payload = exportDimStylesJson(currentDoc);
        const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${currentDoc.metadata.filename.replace(/\.[^.]+$/, '')}_dimstyles.json`;
        a.click();
        URL.revokeObjectURL(url);
        showSaveToast('DIMEX: Exported dimension styles JSON.', 'success');
        appendLog('DIMEX: Exported dimension styles to JSON.', 'info');
        setLastCommandId('DIMEX');
        return;
      }
      if (cmdId === 'PROPULATE') {
        const payload = exportDrawingPropsJson(currentDoc);
        const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${currentDoc.metadata.filename.replace(/\.[^.]+$/, '')}_properties.json`;
        a.click();
        URL.revokeObjectURL(url);
        showSaveToast('PROPULATE: Exported drawing properties JSON.', 'success');
        appendLog('PROPULATE: Exported drawing properties to JSON.', 'info');
        setLastCommandId('PROPULATE');
        return;
      }
      if (cmdId === 'TOLERANCE' && !launchOpts?.fromDialog) {
        openSystemModal('tolerance');
        return;
      }
      if (cmdId === 'PEDIT' && selectedIds.size === 1) {
        const sid = Array.from(selectedIds)[0];
        const ent = spaceEnts.find((e) => e.id === sid);
        if (ent && (ent.type === 'polyline' || ent.type === 'line' || ent.type === 'rect' || ent.type === 'polygon')) {
          openSystemModal('pedit', { entityId: ent.id });
          return;
        }
      }
      if (cmdId === 'SPLINEDIT' && selectedIds.size === 1) {
        const sid = Array.from(selectedIds)[0];
        const ent = spaceEnts.find((e) => e.id === sid);
        if (ent?.type === 'spline') {
          openSystemModal('splinedit', { entityId: ent.id });
          return;
        }
      }
      if (cmdId === 'FLATTEN') {
        const res = flattenDocumentEntities(currentDoc);
        if (res.flattenedCount > 0) {
          updateDocument(() => res.doc, true);
          showSaveToast(`FLATTEN: Reset Z elevation to 0 on ${res.flattenedCount} object(s).`, 'success');
          appendLog(`FLATTEN: Reset Z=0 on ${res.flattenedCount} object(s).`, 'info');
        } else {
          appendLog('FLATTEN: All drawing entities already lie on Z=0 plane.', 'info');
        }
        setLastCommandId('FLATTEN');
        return;
      }
      if (cmdId === 'CHSPACE' && selectedIds.size > 0) {
        const res = changeSpaceEntities(currentDoc, selectedIds);
        if (res.ok) {
          updateDocument(() => res.doc, true);
          setSelectedIds(new Set());
          showSaveToast(res.message, 'success');
          appendLog(`CHSPACE: ${res.message}`, 'info');
        } else {
          showSaveToast(res.message, 'error');
          appendLog(`CHSPACE: ${res.message}`, 'error');
        }
        setLastCommandId('CHSPACE');
        return;
      }
      if (cmdId === 'GCAUTOCONSTRAIN') {
        const ids =
          selectedIds.size > 0
            ? Array.from(selectedIds)
            : spaceEnts.filter((e) => !e.isMarkup).map((e) => e.id);
        const res = autoConstrainEntitiesInDoc(currentDoc, ids);
        if (res.ok) {
          updateDocument(() => res.doc, true);
          showSaveToast(`Auto-Constrain added ${res.addedCount} constraint(s).`, 'success');
          appendLog(`GCAUTOCONSTRAIN: Added ${res.addedCount} geometric constraint(s).`, 'info');
        } else {
          appendLog('GCAUTOCONSTRAIN: No orthogonal/concentric constraints inferred.', 'info');
        }
        setLastCommandId('GCAUTOCONSTRAIN');
        return;
      }
      if (cmdId === 'DELCON' && selectedIds.size > 0) {
        updateDocument(
          (prev) => ({
            ...prev,
            geometricConstraints: (prev.geometricConstraints || []).filter(
              (g) => !g.entityIds.some((id) => selectedIds.has(id))
            ),
            dimensionalConstraints: (prev.dimensionalConstraints || []).filter(
              (d) => !d.entityIds.some((id) => selectedIds.has(id))
            ),
          }),
          true
        );
        showSaveToast('Deleted parametric constraints on selected objects.', 'success');
        appendLog('DELCON: Cleared constraints from selected objects.', 'info');
        setLastCommandId('DELCON');
        return;
      }
      if (
        (cmdId === 'GCCOINCIDENT' ||
          cmdId === 'GCPARALLEL' ||
          cmdId === 'GCPERPENDICULAR' ||
          cmdId === 'GCTANGENT' ||
          cmdId === 'GCCONCENTRIC' ||
          cmdId === 'GCSYMMETRIC' ||
          cmdId === 'GCEQUAL' ||
          cmdId === 'GCFIX' ||
          cmdId === 'GCHORIZONTAL' ||
          cmdId === 'GCVERTICAL') &&
        selectedIds.size > 0
      ) {
        const gcMap: Record<string, Parameters<typeof addGeometricConstraintToDoc>[1]> = {
          GCCOINCIDENT: 'coincident',
          GCPARALLEL: 'parallel',
          GCPERPENDICULAR: 'perpendicular',
          GCTANGENT: 'tangent',
          GCCONCENTRIC: 'concentric',
          GCSYMMETRIC: 'symmetric',
          GCEQUAL: 'equal',
          GCFIX: 'fix',
          GCHORIZONTAL: 'horizontal',
          GCVERTICAL: 'vertical',
        };
        const gcType = gcMap[cmdId];
        const minReq = gcType === 'fix' || gcType === 'horizontal' || gcType === 'vertical' ? 1 : 2;
        if (selectedIds.size >= minReq) {
          const res = addGeometricConstraintToDoc(currentDoc, gcType, Array.from(selectedIds));
          if (res.ok) {
            updateDocument(() => res.doc, true);
            showSaveToast(res.message, 'success');
            appendLog(`${cmdId}: ${res.message}`, 'info');
            setLastCommandId(cmdId);
            return;
          }
        }
      }
      if (
        (cmdId === 'DCLINEAR' || cmdId === 'DCALIGNED' || cmdId === 'DCRADIUS' || cmdId === 'DCANGULAR') &&
        selectedIds.size === 1
      ) {
        const sid = Array.from(selectedIds)[0];
        const dcType = cmdId.toLowerCase() as Parameters<typeof addDimensionalConstraintToDoc>[1];
        const res = addDimensionalConstraintToDoc(currentDoc, dcType, sid);
        if (res.ok) {
          updateDocument(() => res.doc, true);
          showSaveToast(`Added ${res.paramName} = ${res.value}`, 'success');
          appendLog(`${cmdId}: Locked parameter ${res.paramName} = ${res.value}.`, 'info');
          setLastCommandId(cmdId);
          return;
        }
      }
      if (cmdId === 'REVERSE' && selectedIds.size > 0) {
        updateSpaceEntities(
          (ents) => ents.map((e) => (selectedIds.has(e.id) && !isLayerLocked(e.layerId) ? reverseEntityVertices(e) : e)),
          true
        );
        showSaveToast(`Reversed vertex order on ${selectedIds.size} object(s).`, 'success');
        appendLog(`REVERSE: Reversed vertex order on ${selectedIds.size} object(s).`, 'info');
        setLastCommandId('REVERSE');
        return;
      }
      if (cmdId === 'SETBYLAYER' && selectedIds.size > 0) {
        updateSpaceEntities(
          (ents) => ents.map((e) => (selectedIds.has(e.id) && !isLayerLocked(e.layerId) ? setEntityByLayerProps(e) : e)),
          true
        );
        showSaveToast(`Reset ${selectedIds.size} object(s) to BYLAYER properties.`, 'success');
        appendLog(`SETBYLAYER: Reset Color, Linetype, Lineweight to BYLAYER.`, 'info');
        setLastCommandId('SETBYLAYER');
        return;
      }
      if (cmdId === 'BURST' && selectedIds.size > 0) {
        let count = 0;
        updateSpaceEntities((ents, prev) => {
          const out: CadEntity[] = [];
          for (const e of ents) {
            if (selectedIds.has(e.id) && e.type === 'blockref' && !isLayerLocked(e.layerId)) {
              out.push(...burstBlockReferenceEntities(e, prev.blocks));
              count++;
            } else {
              out.push(e);
            }
          }
          return out;
        }, true);
        if (count > 0) {
          setSelectedIds(new Set());
          appendLog(`BURST: Exploded ${count} block(s) keeping attribute values as Text.`, 'info');
          setLastCommandId('BURST');
          return;
        }
      }
      if (cmdId === 'TXTEXP' && selectedIds.size > 0) {
        let count = 0;
        updateSpaceEntities((ents) => {
          const out: CadEntity[] = [];
          for (const e of ents) {
            if (selectedIds.has(e.id) && e.type === 'text' && !isLayerLocked(e.layerId)) {
              out.push(...explodeTextEntityToPolylines(e));
              count++;
            } else {
              out.push(e);
            }
          }
          return out;
        }, true);
        if (count > 0) {
          setSelectedIds(new Set());
          appendLog(`TXTEXP: Exploded ${count} text entity/entities into vector polylines.`, 'info');
          setLastCommandId('TXTEXP');
          return;
        }
      }
      if (cmdId === 'REGION' && selectedIds.size > 0) {
        let created = 0;
        updateSpaceEntities((ents) => {
          const out: CadEntity[] = [];
          for (const e of ents) {
            if (selectedIds.has(e.id) && !isLayerLocked(e.layerId)) {
              const poly = extractClosedEntityPolygon(e);
              if (poly && poly.length >= 3) {
                out.push({
                  id: e.id,
                  type: 'polyline',
                  layerId: e.layerId,
                  color: e.color,
                  linetype: e.linetype,
                  lineweight: e.lineweight,
                  transparency: e.transparency,
                  points: poly,
                  closed: true,
                });
                created++;
                continue;
              }
            }
            out.push(e);
          }
          return out;
        }, true);
        if (created > 0) {
          appendLog(`REGION: Converted ${created} closed loop(s) to 2D Region(s).`, 'info');
          setLastCommandId('REGION');
          return;
        }
      }
      if (cmdId === 'MEASURERADIUS') {
        if (selectedIdsRef.current.size === 1) {
          const sid = Array.from(selectedIdsRef.current)[0];
          const hit = spaceEnts.find((e) => e.id === sid);
          if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
            const radStr = formatDualLength(hit.radius, currentDoc.settings);
            const diaStr = formatDualLength(hit.radius * 2, currentDoc.settings);
            const summary = `Radius = ${radStr} | Diameter = ${diaStr}`;
            appendLog(`MEASURERADIUS: ${summary}`, 'info');
            setMeasureCopied(false);
            setMeasureResult({
              title: 'Measure Radius & Diameter',
              metrics: [
                { label: 'Radius', value: radStr },
                { label: 'Diameter', value: diaStr },
              ],
              copyText: summary,
            });
            return;
          }
        }
        setLastCommandId('MEASURERADIUS');
        setActiveCommand({
          id: 'MEASURERADIUS',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('MEASURERADIUS: Click a Circle or Arc to inspect Radius & Diameter.', 'command');
        return;
      }
      if (cmdId === 'MEASUREANGLE') {
        setLastCommandId('MEASUREANGLE');
        setActiveCommand({
          id: 'MEASUREANGLE',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('MEASUREANGLE: Click vertex point, then two ray endpoints.', 'command');
        return;
      }
      if (cmdId === 'COPYLINK') {
        performCopyLink();
        setLastCommandId('COPYLINK');
        return;
      }
      if (cmdId === 'PASTEORIG') {
        performPasteOriginal();
        setLastCommandId('PASTEORIG');
        return;
      }
      if (cmdId === 'PASTEASHYPERLINK') {
        performPasteAsHyperlink();
        setLastCommandId('PASTEASHYPERLINK');
        return;
      }
      if (cmdId === 'CUTCLIP') {
        const selEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
        performCutClipboard(selEnts, null);
        setLastCommandId('CUTCLIP');
        return;
      }
      if (cmdId === 'COPYCLIP') {
        const selEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
        performCopyClipboard(selEnts, null);
        setLastCommandId('COPYCLIP');
        return;
      }
      if (cmdId === 'PASTECLIP') {
        if (clipboardRef.current.length === 0) {
          appendLog('PASTECLIP: Clipboard is empty.', 'info');
          return;
        }
        setLastCommandId('PASTECLIP');
        if (clipboardBasePointRef.current) {
          setActiveCommand({
            id: 'PASTECLIP',
            step: 0,
            points: [],
            refs: [],
            selectedIdsAtStart: [],
            numericParam: 1,
            numericParam2: 0,
            textParam: '',
            targetEntityIds: [],
          });
          appendLog('PASTECLIP: Click insertion point on canvas to place copied objects.', 'command');
          return;
        }
        const origin = computeEntitiesOrigin(clipboardRef.current, currentDoc.blocks);
        performPasteAtPoint({ x: origin.x + 400, y: origin.y - 400 }, { asBlock: false });
        return;
      }
      if (cmdId === 'PASTEBLOCK') {
        if (clipboardRef.current.length === 0) {
          appendLog('PASTEBLOCK: Clipboard is empty.', 'info');
          return;
        }
        setLastCommandId('PASTEBLOCK');
        if (clipboardBasePointRef.current) {
          setActiveCommand({
            id: 'PASTEBLOCK',
            step: 0,
            points: [],
            refs: [],
            selectedIdsAtStart: [],
            numericParam: 1,
            numericParam2: 0,
            textParam: '',
            targetEntityIds: [],
          });
          appendLog('PASTEBLOCK: Click insertion point on canvas to insert pasted Block.', 'command');
          return;
        }
        const origin = computeEntitiesOrigin(clipboardRef.current, currentDoc.blocks);
        performPasteAtPoint({ x: origin.x + 400, y: origin.y - 400 }, { asBlock: true });
        return;
      }
      if (cmdId === 'VIEW_PREV') {
        if (viewHistory.length > 0) {
          const prevCam = viewHistory[viewHistory.length - 1];
          setViewFuture((f) => [...f, { ...cameraRef.current }]);
          setViewHistory((h) => h.slice(0, -1));
          animateCameraTo(prevCam, { durationMs: 210 });
          appendLog('VIEW_PREV: Restored previous camera view.', 'info');
        } else {
          appendLog('VIEW_PREV: No previous view in history.', 'info');
        }
        return;
      }
      if (cmdId === 'VIEW_NEXT') {
        if (viewFuture.length > 0) {
          const nextCam = viewFuture[viewFuture.length - 1];
          setViewHistory((h) => [...h, { ...cameraRef.current }]);
          setViewFuture((f) => f.slice(0, -1));
          animateCameraTo(nextCam, { durationMs: 210 });
          appendLog('VIEW_NEXT: Restored next camera view.', 'info');
        } else {
          appendLog('VIEW_NEXT: Already at newest view.', 'info');
        }
        return;
      }
      if (cmdId === 'REDRAW') {
        hoveredIdRef.current = null;
        snapResultRef.current = null;
        hotGripRef.current = null;
        hotViewportGripRef.current = null;
        scheduleCanvasRenderRef.current?.();
        appendLog('REDRAW: Viewport refreshed.', 'command');
        return;
      }
      if (cmdId === 'REGEN' || cmdId === 'REGENALL') {
        hoveredIdRef.current = null;
        snapResultRef.current = null;
        hotGripRef.current = null;
        hotViewportGripRef.current = null;
        updateDocument((prev) => ({ ...prev }), false);
        scheduleCanvasRenderRef.current?.();
        appendLog(
          cmdId === 'REGENALL'
            ? 'REGENALL: Regenerated model and all paper space viewports.'
            : 'REGEN: Drawing regenerated.',
          'command'
        );
        return;
      }
      if (cmdId === 'CLEANSCREEN') {
        setCleanScreen((v) => {
          const next = !v;
          appendLog(`CLEANSCREEN: ${next ? 'ON (Ctrl+0 to restore)' : 'OFF'}.`, 'command');
          return next;
        });
        return;
      }
      if (cmdId === 'UIMANAGER') {
        setUiManagerOpen(true);
        appendLog('UIMANAGER: Opened UI Architecture & Real-Time Controls.', 'command');
        return;
      }
      if (cmdId === 'LOCKUI') {
        setUiArch((prev) => {
          const next = !prev.lockUi;
          appendLog(`LOCKUI: UI layout ${next ? 'LOCKED' : 'UNLOCKED'}.`, 'command');
          return { ...prev, lockUi: next };
        });
        return;
      }
      if (cmdId === 'STEERINGWHEELS') {
        const nextVis =
          currentDoc.settings.navBarVisible === false || currentDoc.settings.viewCubeVisible === false;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              navBarVisible: nextVis,
              viewCubeVisible: nextVis,
            },
          }),
          false
        );
        appendLog(
          `STEERINGWHEELS: Navigation wheel & ViewCube ${nextVis ? 'shown' : 'hidden'}.`,
          'command'
        );
        return;
      }
      if (cmdId === 'SHOWMOTION') {
        const views = currentDoc.namedViews || [];
        if (views.length === 0) {
          openSystemModal('view');
          appendLog('SHOWMOTION: Save Named Views first to play view transitions.', 'info');
          return;
        }
        const rect = containerRef.current?.getBoundingClientRect();
        const w = rect?.width || 800;
        const h = rect?.height || 600;
        const curCam = cameraRef.current;
        const curCx = (w / 2 - curCam.panX) / curCam.zoom;
        const curCy = (curCam.panY - h / 2) / curCam.zoom;
        const curIdx = views.findIndex(
          (nv) =>
            Math.abs(nv.zoom - curCam.zoom) < 1e-6 &&
            Math.hypot(nv.center.x - curCx, nv.center.y - curCy) < 1
        );
        const nextView = views[(curIdx + 1) % views.length];
        const nextCam: ViewportCamera = {
          zoom: nextView.zoom,
          panX: w / 2 - nextView.center.x * nextView.zoom,
          panY: h / 2 + nextView.center.y * nextView.zoom,
        };
        recordCameraHistory(curCam);
        animateCameraTo(nextCam, { durationMs: 320 });
        appendLog(`SHOWMOTION: Transitioned to Named View "${nextView.name}".`, 'command');
        return;
      }
      if (cmdId === 'CAMERA' || cmdId === 'WALK' || cmdId === 'FLY') {
        if (moduleMode === '2d') changeModuleMode('3d');
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, projection3d: 'perspective' },
          }),
          false
        );
        requestView3dPreset(cmdId === 'CAMERA' ? 'sw_iso' : 'front');
        appendLog(
          cmdId === 'CAMERA'
            ? 'CAMERA: Perspective 3D camera active. Orbit/drag to aim or save via Named Views.'
            : `${cmdId}: Perspective navigation active (Drag to look/orbit, Right-drag to pan, Wheel to dolly).`,
          'command'
        );
        return;
      }
      if (cmdId === 'HIDE') {
        if (moduleMode === '2d') changeModuleMode('3d');
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, visualStyle3d: 'hidden_3d' },
          }),
          false
        );
        appendLog('HIDE: Regenerated 3D model with hidden lines removed.', 'command');
        return;
      }
      if (cmdId === 'RENDER') {
        if (moduleMode === '2d') changeModuleMode('3d');
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, visualStyle3d: 'realistic' },
          }),
          false
        );
        appendLog('RENDER: Switched to Realistic shaded rendering (use Render to PNG/PDF to export).', 'command');
        return;
      }
      if (cmdId === 'ANIPATH') {
        stopAnipath();
        const views = currentDoc.namedViews || [];
        if (views.length >= 2 && moduleMode !== '3d') {
          anipathClockRef.current = {
            elapsedMs: 0,
            lastTs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
          };
          const nextState = {
            active: true,
            mode: '2d' as const,
            paused: false,
            loop: false,
            index: 0,
            total: views.length,
            label: views[0].name,
          };
          anipathStateRef.current = nextState;
          setAnipathState(nextState);
          runAnipathLoop();
          appendLog(`ANIPATH: Playing motion path across ${views.length} Named View(s).`, 'command');
          return;
        }
        if (moduleMode === '2d') changeModuleMode('3d');
        const next3d = {
          active: true,
          mode: '3d' as const,
          paused: false,
          loop: true,
          index: 0,
          total: ANIPATH_3D_TOUR.length,
          label: '360° Turntable',
        };
        anipathStateRef.current = next3d;
        setAnipathState(next3d);
        appendLog('ANIPATH: Playing 360° isometric camera motion path preview.', 'command');
        return;
      }
      if (cmdId === 'UCSICON') {
        const nextVis = currentDoc.settings.ucsIconVisible === false;
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, ucsIconVisible: nextVis },
          }),
          false
        );
        appendLog(`UCSICON: ${nextVis ? 'ON' : 'OFF'}.`, 'command');
        return;
      }
      if (cmdId === 'UNGROUP') {
        const selIds = selectedIdsRef.current;
        if (selIds.size === 0) {
          openSystemModal('group');
          return;
        }
        const existingGroups = currentDoc.groups || [];
        const matchedGroupIds = new Set(
          existingGroups.filter((g) => g.entityIds.some((eid) => selIds.has(eid))).map((g) => g.id)
        );
        if (matchedGroupIds.size === 0) {
          appendLog('UNGROUP: Selected entities do not belong to any group.', 'info');
          return;
        }
        updateDocument(
          (prev) => ({
            ...prev,
            groups: (prev.groups || []).filter((g) => !matchedGroupIds.has(g.id)),
            entities: prev.entities.map((e) => (e.groupId && matchedGroupIds.has(e.groupId) ? { ...e, groupId: undefined } : e)),
          }),
          true
        );
        appendLog(`UNGROUP: Dissolved ${matchedGroupIds.size} group(s).`, 'command');
        return;
      }
      if (cmdId === 'EATTEDIT' && selectedIds.size === 1) {
        const sid = Array.from(selectedIds)[0];
        const ent = spaceEnts.find((e) => e.id === sid);
        if (ent?.type === 'blockref') {
          openSystemModal('eattedit', { entityId: ent.id });
          return;
        }
      }
      if (cmdId === 'BHATCH' && !launchOpts?.fromDialog) {
        openSystemModal('bhatch');
        return;
      }
      if (cmdId === 'HATCHEDIT' && selectedIds.size === 1) {
        const sid = Array.from(selectedIds)[0];
        const ent = spaceEnts.find((e) => e.id === sid);
        if (ent?.type === 'hatch') {
          openSystemModal('hatchedit', { entityId: ent.id });
          return;
        }
      }
      if (cmdId === 'TABLEEDIT' && selectedIds.size === 1) {
        const sid = Array.from(selectedIds)[0];
        const ent = spaceEnts.find((e) => e.id === sid);
        if (ent?.type === 'table') {
          openSystemModal('tableedit', { entityId: ent.id });
          return;
        }
      }
      if (workspaceMode === 'fastview' && isModelDraftingCommand(cmdId) && !['DIST', 'AREA', 'ZOOM_WINDOW', 'MARKUP_CALLOUT', 'MARKUP_HIGHLIGHT', 'MARKUP_STAMP', 'MARKUP_FREEHAND'].includes(cmdId)) {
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
        pendingFileOpenModeRef.current = 'open';
        setOpenFileDialogOpen(true);
        return;
      }
      if (cmdId === 'SAVE') {
        const tabId = activeTabIdRef.current;
        const activeTabObj = tabsRef.current.find((t) => t.id === tabId);
        const existingTarget = tabFileTargetsRef.current.get(tabId);
        if (existingTarget) {
          const nextDoc: DrawingDocument =
            currentDoc.metadata.filename === existingTarget.fileName
              ? currentDoc
              : {
                  ...currentDoc,
                  metadata: { ...currentDoc.metadata, filename: existingTarget.fileName },
                };
          const acadVer = resolveDxfVersionFromSaveAs(activeTabObj?.lastSaveFormat);
          const built = buildEditableDocumentPayload(nextDoc, existingTarget.format, acadVer);
          if (!built) {
            showSaveToast('Failed to prepare drawing data for save.', 'error');
            return;
          }
          void (async () => {
            const res = await overwriteLocalFileTarget(existingTarget, built.payload);
            if (res.ok) {
              commitDiskSaveSuccess(
                nextDoc,
                existingTarget,
                `Saved "${existingTarget.fileName}" (same file updated).`,
                activeTabObj?.lastSaveFormat
              );
              appendLog(`QSAVE: Updated "${existingTarget.fileName}" cleanly.`, 'info');
            } else {
              showSaveToast(`Could not update "${existingTarget.fileName}": ${res.error}`, 'error');
              appendLog(`Save failed (${res.error}). Choose a location in Save As.`, 'error');
              setSaveFileDialogMode('save_as');
            }
          })();
          return;
        }

        // First-time Save (no linked disk file handle): open native-style Save dialog
        setSaveFileDialogMode('save');
        appendLog('SAVE: Choose location, folder, filename, and file format.', 'command');
        return;
      }
      if (cmdId === 'SAVEAS') {
        setSaveFileDialogMode('save_as');
        appendLog('SAVEAS: Choose location, folder, filename, and file format.', 'command');
        return;
      }
      if (cmdId === 'DXFOUT') {
        void saveDocumentAs('dxf_2018', currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing');
        return;
      }
      if (cmdId === 'SVGOUT') {
        void saveDocumentAs('svg', currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing', {
          background: 'dark',
        });
        return;
      }
      if (cmdId === 'PNGOUT') {
        void saveDocumentAs('png', currentDoc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing', {
          background: 'dark',
        });
        return;
      }
      if (cmdId === 'DWG') {
        setActiveModal('dwg_notice');
        return;
      }
      if (cmdId === 'DWGPROPS') {
        setActiveModal('dwg_props');
        return;
      }
      if (cmdId === 'TEXTEDIT') {
        setLastCommandId('TEXTEDIT');
        if (pickFirstEnabled && selectedIds.size === 1) {
          const singleId = Array.from(selectedIds)[0];
          const ent = spaceEnts.find((e) => e.id === singleId);
          if (
            ent &&
            (ent.type === 'text' ||
              ent.type === 'mtext' ||
              ent.type === 'attdef' ||
              ent.type === 'leader' ||
              ent.type === 'dimension')
          ) {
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
        appendLog('TEXTEDIT: Click any text, multiline text, attribute, leader, or dimension to edit.', 'command');
        return;
      }

      if (cmdId === 'BLOCK' && pickFirstEnabled && selectedIds.size > 0) {
        setLastCommandId('BLOCK');
        openBlockPromptForSelection(Array.from(selectedIds));
        return;
      }

      if (cmdId === 'INSERT') {
        setLastCommandId('INSERT');
        setRightTab('blocks');
        setShowRightPanels(true);
        openSeparatePanel('panel_blocks');
        const availableBlocks = Object.keys(currentDoc.blocks || {});
        const requested = launchOpts?.textParam;
        const chosenBlk =
          requested && currentDoc.blocks[requested]
            ? requested
            : availableBlocks[0] || '';
        if (!chosenBlk) {
          appendLog('INSERT: No block definitions in drawing yet. Create one with BLOCK (B) or import from the Blocks palette.', 'info');
          return;
        }
        const blkDef = currentDoc.blocks[chosenBlk];
        const autoFactor = blkDef ? computeBlockInsertUnitFactor(blkDef, currentDoc.settings.units) : 1;
        const effectiveScale = launchOpts?.numericParam ?? autoFactor;
        setActiveCommand({
          id: 'INSERT',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: effectiveScale,
          numericParam2: 0,
          textParam: chosenBlk,
          targetEntityIds: [],
        });
        const scaleNote =
          Math.abs(effectiveScale - 1) > 1e-4 ? ` [INSUNITS ×${Number(effectiveScale.toPrecision(4))}]` : '';
        appendLog(
          `INSERT: Click insertion point for block "${chosenBlk}"${scaleNote} (or pick another block in Blocks Panel).`,
          'command'
        );
        return;
      }

      if (cmdId === 'PAN') {
        setLastCommandId('PAN');
        setActiveCommand({
          id: 'PAN',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: 0,
          numericParam2: 0,
          textParam: '',
          targetEntityIds: [],
        });
        appendLog('PAN: Drag on the canvas to pan view (press Esc to exit).', 'command');
        return;
      }

      if (cmdId === 'ERASE' && pickFirstEnabled && selectedIds.size > 0) {
        const selectedEnts = spaceEnts.filter((e) => selectedIds.has(e.id));
        const unlockedCount = selectedEnts.filter((e) => !isLayerLocked(e.layerId)).length;
        const lockedCount = selectedEnts.length - unlockedCount;
        if (unlockedCount > 0) {
          updateSpaceEntities(
            (ents) => ents.filter((e) => !selectedIds.has(e.id) || isLayerLocked(e.layerId)),
            true
          );
        }
        setSelectedIds(new Set());
        appendLog(
          lockedCount > 0
            ? `ERASE: Removed ${unlockedCount} object(s); ${lockedCount} object(s) kept on locked layer(s).`
            : `ERASE: Removed ${unlockedCount} object(s).`,
          unlockedCount > 0 ? 'command' : 'error'
        );
        setLastCommandId('ERASE');
        return;
      }

      if (cmdId === 'EXPLODE' && pickFirstEnabled && selectedIds.size > 0) {
        let explodedCount = 0;
        updateSpaceEntities((ents, prev) => {
          const next: CadEntity[] = [];
          for (const e of ents) {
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
          return next;
        }, true);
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

      if (cmdId === 'JOIN' && pickFirstEnabled && selectedIds.size >= 2) {
        setLastCommandId('JOIN');
        runJoinForIds(Array.from(selectedIds));
        return;
      }

      if (cmdId === 'ARRAY' && pickFirstEnabled && selectedIds.size > 0) {
        setLastCommandId('ARRAY');
        setArrayModalOpen(true);
        return;
      }

      if (cmdId === 'OVERKILL') {
        const lockedIds = new Set(currentDoc.layers.filter((l) => l.locked).map((l) => l.id));
        const { cleaned, removedCount } = runOverkillCleanup(spaceEnts, 0.05, lockedIds);
        if (removedCount > 0) {
          updateSpaceEntities(() => cleaned, true);
          setSelectedIds(new Set());
          appendLog(`OVERKILL: Removed ${removedCount} duplicate/overlapping object(s).`, 'info');
        } else {
          appendLog('OVERKILL: No duplicate overlapping objects found.', 'info');
        }
        setLastCommandId('OVERKILL');
        return;
      }

      if (cmdId === 'PURGE') {
        const { nextDoc, purgedLayers, purgedBlocks } = purgeUnusedDocumentItems(currentDoc);
        if (purgedLayers > 0 || purgedBlocks > 0) {
          updateDocument(() => nextDoc, true);
          showSaveToast(`Purged ${purgedLayers} unused layer(s) and ${purgedBlocks} unused block(s).`, 'success');
          appendLog(`PURGE: Removed ${purgedLayers} unused layer(s) and ${purgedBlocks} block(s).`, 'info');
        } else {
          appendLog('PURGE: No unused layers or unreferenced blocks found.', 'info');
        }
        setLastCommandId('PURGE');
        return;
      }

      if (cmdId === 'UNIVERSALBLOCKS') {
        const { nextDoc, addedCount, updatedCount } = installUniversalPresetBlocks(currentDoc, false);
        if (addedCount > 0 || updatedCount > 0) {
          updateDocument(() => nextDoc, true);
          showSaveToast(
            `Installed ${addedCount} universal block(s)${updatedCount > 0 ? `, tagged ${updatedCount}` : ''}.`,
            'success'
          );
          appendLog(
            `UNIVERSALBLOCKS: Installed ${addedCount} preset block(s)${updatedCount > 0 ? ` and categorized ${updatedCount} existing block(s)` : ''}.`,
            'info'
          );
        } else {
          showSaveToast('All universal preset blocks are already installed.', 'success');
          appendLog('UNIVERSALBLOCKS: All universal preset blocks are already installed.', 'info');
        }
        setLastCommandId('UNIVERSALBLOCKS');
        return;
      }

      if (cmdId === 'AUDIT') {
        const { nextDoc, fixedCount, removedCount } = auditDocumentEntities(currentDoc);
        if (fixedCount > 0 || removedCount > 0) {
          updateDocument(() => nextDoc, true);
          showSaveToast(`Audit complete: ${fixedCount} fixed, ${removedCount} degenerate removed.`, 'success');
          appendLog(`AUDIT: Fixed ${fixedCount} entity reference(s), removed ${removedCount} degenerate object(s).`, 'info');
        } else {
          showSaveToast('Audit passed: 0 errors found.', 'success');
          appendLog('AUDIT: 0 errors found in drawing database.', 'info');
        }
        setLastCommandId('AUDIT');
        return;
      }

      if ((cmdId === 'HATCH' || cmdId === 'GRADIENT' || (cmdId === 'BHATCH' && launchOpts?.fromDialog)) && pickFirstEnabled && selectedIds.size > 0) {
        const hatchPat: HatchPatternName =
          cmdId === 'GRADIENT'
            ? 'GRADIENT'
            : (launchOpts?.textParam as HatchPatternName) || currentDoc.settings.hatchPattern || 'ANSI31';
        const hatchScale = Math.max(0.05, launchOpts?.numericParam ?? currentDoc.settings.hatchScale ?? 200);
        const hStyle = (currentDoc.settings.hatchStyle ?? 0) as 0 | 1 | 2;
        const gapTol = currentDoc.settings.hatchGapTolerance ?? 0.5;
        const hatches: CadEntity[] = [];
        const retainedBoundaries: CadEntity[] = [];
        const selectedEnts = spaceEnts.filter((e) => selectedIds.has(e.id));

        const extractedSelected = selectedEnts
          .map((ent) => ({ ent, poly: extractClosedEntityPolygon(ent) }))
          .filter((item): item is { ent: CadEntity; poly: Point2D[] } => Boolean(item.poly && item.poly.length >= 3));

        // Sort largest area first so enclosing outer shapes can adopt enclosed selected inner islands cleanly
        extractedSelected.sort((a, b) => polygonShoelaceArea(b.poly) - polygonShoelaceArea(a.poly));
        const consumedAsHole = new Set<string>();

        for (let i = 0; i < extractedSelected.length; i++) {
          const item = extractedSelected[i];
          if (consumedAsHole.has(item.ent.id)) continue;

          const holes: Point2D[][] = [];
          if (hStyle !== 2 && extractedSelected.length > 1) {
            for (let j = i + 1; j < extractedSelected.length; j++) {
              const inner = extractedSelected[j];
              if (consumedAsHole.has(inner.ent.id)) continue;
              if (inner.poly.every((v) => polygonShoelaceArea(item.poly) > polygonShoelaceArea(inner.poly) && v !== undefined)) {
                // Verify inner lies completely inside outer item.poly
                const insideOuter = inner.poly.every((v) =>
                  pointInPolygon(v, item.poly)
                );
                if (insideOuter) {
                  holes.push(inner.poly);
                  consumedAsHole.add(inner.ent.id);
                }
              }
            }
          }

          hatches.push(
            buildHatchEntityFromSettings(item.poly, holes, baseEntityProps(), currentDoc.settings, {
              pattern: hatchPat,
              scale: hatchScale,
            })
          );
          if (currentDoc.settings.hatchRetainBoundary) {
            retainedBoundaries.push({
              ...baseEntityProps(),
              id: createId('bnd'),
              type: 'polyline',
              points: item.poly,
              closed: true,
            });
          }
        }

        // Also support 3+ separate lines / open polylines forming closed loops
        if (hatches.length === 0) {
          const closedLoops = detectClosedLoopsFromEntities(selectedEnts, Math.max(0.1, gapTol));
          for (const loop of closedLoops) {
            if (loop.vertices.length >= 3) {
              hatches.push(
                buildHatchEntityFromSettings(loop.vertices, undefined, baseEntityProps(), currentDoc.settings, {
                  pattern: hatchPat,
                  scale: hatchScale,
                })
              );
              if (currentDoc.settings.hatchRetainBoundary) {
                retainedBoundaries.push({
                  ...baseEntityProps(),
                  id: createId('bnd'),
                  type: 'polyline',
                  points: loop.vertices,
                  closed: true,
                });
              }
            }
          }
        }
        if (hatches.length > 0) {
          updateSpaceEntities((ents) => [...ents, ...retainedBoundaries, ...hatches], true);
          appendLog(`HATCH: Created ${hatches.length} "${hatchPat}" fill(s) from selected boundaries.`, 'info');
          setLastCommandId(cmdId);
          return;
        }
      }

      if (effectiveCmdId === 'DIMCONTINUE' || effectiveCmdId === 'DIMBASELINE') {
        const selectedDim =
          pickFirstEnabled && selectedIds.size > 0
            ? spaceEnts.find(
                (e): e is DimensionEntity =>
                  selectedIds.has(e.id) &&
                  e.type === 'dimension' &&
                  (e.subtype === 'linear' || e.subtype === 'aligned')
              )
            : undefined;
        const fallbackDim =
          selectedDim ||
          lastLinearDim ||
          [...spaceEnts]
            .reverse()
            .find((e): e is DimensionEntity => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned')) ||
          null;
        if (!fallbackDim) {
          appendLog(
            `${effectiveCmdId}: No Linear or Aligned dimension exists yet — starting Linear Dimension first.`,
            'info'
          );
          effectiveCmdId = 'DIMLINEAR';
        } else if (fallbackDim !== lastLinearDim) {
          setLastLinearDim(fallbackDim);
        }
      }

      // Interactive multi-step commands
      setLastCommandId(effectiveCmdId);
      const selArr = pickFirstEnabled ? Array.from(selectedIds) : [];
      const isHatchFamily =
        effectiveCmdId === 'HATCH' || effectiveCmdId === 'BHATCH' || effectiveCmdId === 'GRADIENT';
      const defaultParam = isHatchFamily
        ? (launchOpts?.numericParam ?? currentDoc.settings.hatchScale ?? 200)
        : effectiveCmdId === 'OFFSET' || effectiveCmdId === 'MLINE'
          ? 200
          : effectiveCmdId === 'FILLET' || effectiveCmdId === 'CHAMFER'
            ? 150
            : effectiveCmdId === 'POLYGON'
              ? 6
              : effectiveCmdId === 'LENGTHEN'
                ? 500
                : effectiveCmdId === 'TABLE'
                  ? 4
                  : effectiveCmdId === 'DONUT'
                    ? 200
                    : effectiveCmdId === 'DIVIDE'
                      ? 4
                      : effectiveCmdId === 'MEASURE'
                        ? 500
                        : effectiveCmdId === 'ARRAYPATH'
                          ? 6
                          : effectiveCmdId === 'DIMSPACE'
                            ? 250
                            : effectiveCmdId === 'DIMEDIT_OBLIQUE'
                              ? 30
                              : effectiveCmdId === 'BREAKLINE'
                                ? 150
                                : 0;
      const defaultParam2 =
        effectiveCmdId === 'TABLE'
          ? 3
          : effectiveCmdId === 'DONUT'
            ? 500
            : isHatchFamily
              ? (currentDoc.settings.hatchAngle ?? 0)
              : defaultParam;
      const defaultTextParam =
        effectiveCmdId === 'GRADIENT'
          ? 'GRADIENT'
          : isHatchFamily
            ? (launchOpts?.textParam || currentDoc.settings.hatchPattern || 'ANSI31')
            : effectiveCmdId === 'CIRCLE'
              ? 'R'
              : effectiveCmdId === 'ARC'
                ? 'CSE'
                : effectiveCmdId === 'POLYGON'
                  ? 'I'
                  : effectiveCmdId === 'ALIGN'
                    ? 'NOSCALE'
                    : '';

      let initialPoints: Point2D[] = [];
      let initialTargets: string[] = [];
      if (effectiveCmdId === 'ADD_LEADER' && pickFirstEnabled && selectedIds.size === 1) {
        const targetEnt = spaceEnts.find((e) => e.id === selArr[0]);
        if (targetEnt?.type === 'leader') {
          initialTargets = [targetEnt.id];
        }
      }
      if (
        (effectiveCmdId === 'DIMRADIUS' ||
          effectiveCmdId === 'DIMDIAMETER' ||
          effectiveCmdId === 'DIMARC') &&
        pickFirstEnabled &&
        selectedIds.size === 1
      ) {
        const targetEnt = spaceEnts.find((e) => e.id === selArr[0]);
        if (effectiveCmdId === 'DIMARC' && targetEnt?.type === 'arc') {
          initialPoints = [
            polarPoint(targetEnt.center, targetEnt.radius, targetEnt.startAngle),
            polarPoint(targetEnt.center, targetEnt.radius, targetEnt.endAngle),
            targetEnt.center,
          ];
          initialTargets = [targetEnt.id];
        } else if (
          (effectiveCmdId === 'DIMRADIUS' || effectiveCmdId === 'DIMDIAMETER') &&
          targetEnt &&
          (targetEnt.type === 'circle' || targetEnt.type === 'arc')
        ) {
          const midAng = targetEnt.type === 'arc' ? (targetEnt.startAngle + targetEnt.endAngle) / 2 : Math.PI / 4;
          initialPoints = [
            targetEnt.center,
            polarPoint(targetEnt.center, targetEnt.radius, midAng),
          ];
          initialTargets = [targetEnt.id];
        }
      }

      let nextLeaderOrder: LeaderPlacementOrder | null = null;
      if (effectiveCmdId === 'LEADER' || effectiveCmdId === 'MLEADER') {
        const isMulti = effectiveCmdId === 'MLEADER';
        const curDoc = docRef.current;
        const activeStyle =
          curDoc.mleaderStyles?.find((s) => s.id === curDoc.activeMLeaderStyleId) || curDoc.mleaderStyles?.[0];
        const fallbackH =
          curDoc.dimStyles.find((d) => d.id === curDoc.activeDimStyleId)?.textHeight ||
          curDoc.dimStyles[0]?.textHeight ||
          curDoc.textStyles[0]?.height ||
          180;
        const freshOpts = leaderOptionsFromStyle(
          activeStyle,
          fallbackH,
          isMulti,
          curDoc.activeTextStyleId || 'txt_standard'
        );
        nextLeaderOrder = freshOpts.placementOrder;
        updateLeaderDraftOpts(freshOpts);
      }

      const preselectedLeaderIds =
        effectiveCmdId === 'MLEADER_ALIGN' || effectiveCmdId === 'MLEADER_COLLECT'
          ? selArr.filter((id) => spaceEnts.some((e) => e.id === id && e.type === 'leader'))
          : [];
      const isTransformNeedingSelection = ['MOVE', 'COPY', 'ROTATE', 'SCALE', 'MIRROR', 'ALIGN', 'CUTBASE', 'COPYBASE'].includes(effectiveCmdId);
      const isLeaderGroupCommand = effectiveCmdId === 'MLEADER_ALIGN' || effectiveCmdId === 'MLEADER_COLLECT';
      if (
        !pickFirstEnabled &&
        selectedIds.size > 0 &&
        (isTransformNeedingSelection ||
          isLeaderGroupCommand ||
          ['BLOCK', 'ERASE', 'EXPLODE', 'JOIN', 'ARRAY'].includes(effectiveCmdId))
      ) {
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
      }
      const initialStep =
        (isTransformNeedingSelection && selArr.length > 0) ||
        (effectiveCmdId === 'ARRAYPOLAR' && selArr.length > 0) ||
        (isLeaderGroupCommand && preselectedLeaderIds.length >= 2)
          ? 1
          : 0;
      const effectiveTextParam =
        launchOpts?.textParam !== undefined
          ? launchOpts.textParam
          : nextLeaderOrder
            ? nextLeaderOrder
            : effectiveCmdId === 'MLEADER_ALIGN'
              ? 'vertical'
              : effectiveCmdId === 'MLEADER_COLLECT'
                ? 'newline'
                : defaultTextParam;

      setActiveCommand({
        id: effectiveCmdId,
        step: initialStep,
        points: initialPoints,
        refs: [],
        selectedIdsAtStart: isLeaderGroupCommand ? preselectedLeaderIds : selArr,
        numericParam: launchOpts?.numericParam !== undefined ? launchOpts.numericParam : defaultParam,
        numericParam2: defaultParam2,
        textParam: effectiveTextParam,
        targetEntityIds: initialTargets,
        selectRemoveMode: false,
        subSelectMode: null,
        selectionUndoStack: [],
      });
      appendLog(
        launchOpts?.textParam ? `Command: ${effectiveCmdId} [${launchOpts.textParam}]` : `Command: ${effectiveCmdId}`,
        'command'
      );
    },
    [
      appendLog,
      baseEntityProps,
      buildEditableDocumentPayload,
      changeModuleMode,
      commitDiskSaveSuccess,
      createNewDwgTab,
      createNewPaperLayout,
      getSpaceEntities,
      handleLayoutRibbonAction,
      handleRedo,
      handleUndo,
      isLayerLocked,
      lastLinearDim,
      moduleMode,
      multiSelectMode,
      openBlockPromptForSelection,
      openEditTextForEntity,
      openSystemModal,
      performCopyClipboard,
      performCopyLink,
      performCutClipboard,
      performPasteAsHyperlink,
      performPasteAtPoint,
      performPasteOriginal,
      recordedSteps,
      requestView3dPreset,
      runJoinForIds,
      saveDocumentAs,
      selectedIds,
      selectedSolidIds,
      openSeparatePanel,
      setRightTab,
      setShowRightPanels,
      showSaveToast,
      switchLayout,
      updateDocument,
      updateLeaderDraftOpts,
      updateSpaceEntities,
      viewFuture,
      viewHistory,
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
    const hasLinearOrAlignedDim =
      Boolean(lastLinearDim) ||
      getSpaceEntities(doc).some((e) => e.type === 'dimension' && (e.subtype === 'linear' || e.subtype === 'aligned'));
    const info = getCommandStepPrompt(
      activeCommand
        ? {
            id: activeCommand.id,
            step: activeCommand.step,
            pointsCount: activeCommand.points.length,
            selectedCount: activeCommand.selectedIdsAtStart.length,
            targetCount: activeCommand.targetEntityIds.length,
            numericParam: activeCommand.numericParam,
            numericParam2: activeCommand.numericParam2,
            textParam: activeCommand.selectRemoveMode ? 'remove' : activeCommand.textParam,
            multiple: activeCommand.multiple,
            copyMode: activeCommand.copyMode,
            eraseSource: activeCommand.eraseSource,
            throughMode: activeCommand.throughMode,
            breakTwoPoint: activeCommand.breakTwoPoint,
            lengthenMode: activeCommand.lengthenMode,
            dimSelectObj: activeCommand.dimSelectObj,
            rectDimMode: activeCommand.rectDimMode,
          }
        : null,
      isTwoClickBoxSelecting,
      hasLinearOrAlignedDim
    );
    return info.options ? { prompt: info.prompt, options: info.options } : { prompt: info.prompt };
  }, [activeCommand, doc, getSpaceEntities, isTwoClickBoxSelecting, lastLinearDim]);

  // Compute associative ref if snapped to an entity grip
  const captureAssocRef = useCallback(
    (snap: SnapResult | null): { entityId: string; gripIndex: number } | null => {
      if (!snap?.entityId) return null;
      const ent = getSpaceEntities(docRef.current).find((e) => e.id === snap.entityId);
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
    [getSpaceEntities]
  );

  // Advance active command with a resolved world point
  // rawPt preserves exact cursor/touch hit coordinates for entity selection & pick-side decisions without OSNAP hijacking
  const handleCommandPoint = useCallback(
    (pt: Point2D, snap: SnapResult | null, pickPx = 12, rawPt?: Point2D, shiftKey = false) => {
      if (!activeCommand) return;
      const c = activeCommand;
      const baseProps = baseEntityProps();
      const effCam = getEffectiveCamera();
      const pickTol = pickPx / Math.max(1e-6, effCam.zoom);
      const pickWorld = rawPt ?? pt;
      const currentDoc = docRef.current;
      const spaceEnts = getSpaceEntities(currentDoc);

      switch (c.id) {
        case 'MVIEW': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const p0 = c.points[0];
            const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId);
            if (lay && !lay.isModel) {
              const { height: sheetH } = getPaperSheetSizeMm(lay);
              const minX = Math.min(p0.x, pt.x);
              const maxX = Math.max(p0.x, pt.x);
              const minY = Math.min(p0.y, pt.y);
              const maxY = Math.max(p0.y, pt.y);
              const vpW = Math.max(15, maxX - minX);
              const vpH = Math.max(15, maxY - minY);
              const bbox = getDocumentBBox(currentDoc.entities, currentDoc.blocks);
              const modelCenter = bbox
                ? { x: (bbox.minX + bbox.maxX) / 2, y: (bbox.minY + bbox.maxY) / 2 }
                : { x: 0, y: 0 };
              const modelScale = bbox
                ? Math.max(
                    1e-6,
                    Math.min(
                      (vpW * 0.85) / Math.max(1, bbox.maxX - bbox.minX),
                      (vpH * 0.85) / Math.max(1, bbox.maxY - bbox.minY)
                    )
                  )
                : 0.02;
              const newVp: PaperViewport = {
                id: createId('vp'),
                name: `Viewport ${lay.viewports.length + 1}`,
                x: minX,
                y: sheetH - maxY,
                width: vpW,
                height: vpH,
                modelCenter,
                modelScale,
                locked: false,
                showBorder: true,
              };
              updateDocument(
                (prev) => ({
                  ...prev,
                  layouts: prev.layouts.map((l) =>
                    l.id === lay.id ? { ...l, viewports: [...l.viewports, newVp] } : l
                  ),
                }),
                true
              );
              selectedViewportIdRef.current = newVp.id;
              setSelectedViewportId(newVp.id);
              appendLog(`MVIEW: Created ${vpW.toFixed(1)}×${vpH.toFixed(1)} mm viewport on ${lay.name}. Double-click inside it to pan/zoom Model Space.`, 'info');
            }
            setActiveCommand(null);
          }
          break;
        }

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
            updateSpaceEntities((ents) => [...ents, newLine], true);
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
            updateSpaceEntities(
              (ents) => [
                ...ents,
                {
                  ...baseProps,
                  id: createId(c.id.toLowerCase()),
                  type: c.id === 'XLINE' ? 'xline' : 'ray',
                  origin,
                  direction: dir,
                },
              ],
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'CIRCLE': {
          if (c.textParam === '3P') {
            if (c.points.length < 2) {
              setActiveCommand({ ...c, points: [...c.points, pt] });
            } else {
              const spec = circleFrom3Points(c.points[0], c.points[1], pt);
              if (!spec) {
                appendLog('CIRCLE: Three points are collinear; pick a non-collinear third point.', 'error');
                break;
              }
              updateSpaceEntities(
                (ents) => [
                  ...ents,
                  {
                    ...baseProps,
                    id: createId('circle'),
                    type: 'circle',
                    center: spec.center,
                    radius: Math.max(0.5, spec.radius),
                  },
                ],
                true
              );
              setActiveCommand(null);
            }
          } else if (c.textParam === '2P') {
            if (c.points.length === 0) {
              setActiveCommand({ ...c, points: [pt] });
            } else {
              const center = midpoint(c.points[0], pt);
              const r = Math.max(0.5, dist(c.points[0], pt) / 2);
              updateSpaceEntities(
                (ents) => [...ents, { ...baseProps, id: createId('circle'), type: 'circle', center, radius: r }],
                true
              );
              setActiveCommand(null);
            }
          } else if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const rawDist = dist(c.points[0], pt);
            const r = Math.max(0.5, c.textParam === 'D' ? rawDist / 2 : rawDist);
            updateSpaceEntities(
              (ents) => [...ents, { ...baseProps, id: createId('circle'), type: 'circle', center: c.points[0], radius: r }],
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
            updateSpaceEntities(
              (ents) => [
                ...ents,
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
              true
            );
            setActiveCommand(null);
          } else {
            const center = c.points[0];
            const start = c.points[1];
            const r = Math.max(0.5, dist(center, start));
            const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
            const endAngle = Math.atan2(pt.y - center.y, pt.x - center.x);
            updateSpaceEntities(
              (ents) => [...ents, { ...baseProps, id: createId('arc'), type: 'arc', center, radius: r, startAngle, endAngle }],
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
            updateSpaceEntities(
              (ents) => [...ents, { ...baseProps, id: createId('ellipse'), type: 'ellipse', center, rx, ry, rotation }],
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
            updateSpaceEntities(
              (ents) => [...ents, { ...baseProps, id: createId('rect'), type: 'rect', p1: c.points[0], p2: pt }],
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
            updateSpaceEntities(
              (ents) => [
                ...ents,
                {
                  ...baseProps,
                  id: createId('poly'),
                  type: 'polygon',
                  center,
                  radius,
                  sides: Math.max(3, Math.round(c.numericParam || 6)),
                  rotation,
                  inscribed: c.textParam !== 'C',
                },
              ],
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'POINT': {
          updateSpaceEntities(
            (ents) => [...ents, { ...baseProps, id: createId('pt'), type: 'point', position: pt }],
            true
          );
          break;
        }

        case 'BOUNDARY': {
          const matched = findSmallestEnclosingBoundary(pickWorld, visibleEntities);
          if (matched && matched.boundary.length >= 3) {
            updateSpaceEntities(
              (ents) => [
                ...ents,
                {
                  ...baseProps,
                  id: createId('bnd'),
                  type: 'polyline',
                  points: matched.boundary,
                  closed: true,
                },
              ],
              true
            );
            appendLog('BOUNDARY: Closed polyline boundary generated.', 'info');
            setActiveCommand(null);
          } else {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          }
          break;
        }

        case 'HATCH':
        case 'BHATCH':
        case 'GRADIENT': {
          const gapTol = doc.settings.hatchGapTolerance ?? 0.5;
          const matched = findEnclosingBoundaryWithIslands(pickWorld, visibleEntities, gapTol);
          let boundary: Point2D[] = matched ? matched.boundary : [];
          const holes: Point2D[][] = matched ? matched.holes : [];
          if (boundary.length < 3) {
            const tol = Math.max(pickTol, 14 / Math.max(1e-5, effCam.zoom));
            const hit = hitTestEntities(pickWorld, visibleEntities, tol, doc.blocks);
            if (hit) {
              const extracted = extractClosedEntityPolygon(hit);
              if (extracted && extracted.length >= 3) boundary = extracted;
            }
          }
          if (boundary.length >= 3) {
            const pat: HatchPatternName =
              c.id === 'GRADIENT' ? 'GRADIENT' : (c.textParam as HatchPatternName) || doc.settings.hatchPattern || 'ANSI31';
            const hatchScale = Math.max(0.05, c.numericParam || doc.settings.hatchScale || 200);
            const hatchAngle = c.numericParam2 ?? doc.settings.hatchAngle ?? 0;
            const hatchEnt = buildHatchEntityFromSettings(boundary, holes, baseProps, doc.settings, {
              pattern: pat,
              scale: hatchScale,
              angle: hatchAngle,
              doubleHatch: c.multiple ?? doc.settings.hatchDouble ?? false,
            });
            const extraBoundaries: CadEntity[] = doc.settings.hatchRetainBoundary
              ? [
                  { ...baseProps, id: createId('bnd'), type: 'polyline', points: boundary, closed: true },
                  ...holes.map((hPts) => ({
                    ...baseProps,
                    id: createId('bnd_hole'),
                    type: 'polyline' as const,
                    points: hPts,
                    closed: true,
                  })),
                ]
              : [];
            updateSpaceEntities((ents) => [...ents, ...extraBoundaries, hatchEnt], true);
            appendLog(
              `${c.id}: "${pat}" created${holes.length > 0 && doc.settings.hatchStyle !== 2 ? ` (${holes.length} island hole${holes.length === 1 ? '' : 's'} detected)` : ''}. Click another region or press ESC/Enter to finish.`,
              'info'
            );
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
              updateSpaceEntities(
                (ents, prev) => {
                  const styleHeight =
                    prev.textStyles.find((s) => s.id === prev.activeTextStyleId)?.height ||
                    prev.textStyles[0]?.height ||
                    prev.dimStyles.find((d) => d.id === prev.activeDimStyleId)?.textHeight ||
                    prev.dimStyles[0]?.textHeight ||
                    180;
                  return [
                    ...ents,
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
                  ];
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
          const blkDef = blkName ? doc.blocks[blkName] : undefined;
          if (blkName && blkDef) {
            const initAttrs: Record<string, string> = {};
            if (blkDef.attributes) {
              for (const def of blkDef.attributes) {
                initAttrs[def.tag] = def.defaultValue || '';
              }
            }
            const insertedId = createId('blk');
            updateSpaceEntities(
              (ents) => [
                ...ents,
                {
                  ...baseProps,
                  id: insertedId,
                  type: 'blockref',
                  blockName: blkName,
                  position: pt,
                  scaleX: c.numericParam || 1,
                  scaleY: c.numericParam || 1,
                  rotation: c.numericParam2 || 0,
                  attributes: Object.keys(initAttrs).length > 0 ? initAttrs : undefined,
                },
              ],
              true
            );
            appendLog(`Inserted block "${blkName}" at (${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}).`, 'info');
            if (blkDef.attributes && blkDef.attributes.length > 0) {
              openSystemModal('eattedit', { entityId: insertedId });
            }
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
              updateSpaceEntities(
                (ents) =>
                  ents.map((e) =>
                    selSet.has(e.id) && !isLayerLocked(e.layerId) ? translateEntity(e, delta) : e
                  ),
                true
              );
              setActiveCommand(null);
            } else {
              updateSpaceEntities(
                (ents) => [
                  ...ents,
                  ...ents
                    .filter((e) => selSet.has(e.id))
                    .map((e) => ({ ...translateEntity(e, delta), id: createId(e.type) })),
                ],
                true
              );
            }
          }
          break;
        }

        case 'CUTBASE':
        case 'COPYBASE': {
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
          const selSet = new Set(c.selectedIdsAtStart);
          const picked = spaceEnts.filter((e) => selSet.has(e.id));
          if (c.id === 'CUTBASE') {
            performCutClipboard(picked, pt);
          } else {
            performCopyClipboard(picked, pt);
          }
          setActiveCommand(null);
          break;
        }

        case 'PASTECLIP': {
          performPasteAtPoint(pt, { asBlock: false });
          setActiveCommand(null);
          break;
        }

        case 'PASTEBLOCK': {
          performPasteAtPoint(pt, { asBlock: true });
          setActiveCommand(null);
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
            if (c.copyMode) {
              updateSpaceEntities(
                (ents) => [
                  ...ents,
                  ...ents
                    .filter((e) => selSet.has(e.id))
                    .map((e) => ({ ...rotateEntity(e, base, ang), id: createId(e.type) })),
                ],
                true
              );
              appendLog(`ROTATE: Copied & rotated ${selSet.size} object(s).`, 'info');
            } else {
              updateSpaceEntities(
                (ents) =>
                  ents.map((e) =>
                    selSet.has(e.id) && !isLayerLocked(e.layerId) ? rotateEntity(e, base, ang) : e
                  ),
                true
              );
            }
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
            if (c.copyMode) {
              updateSpaceEntities(
                (ents) => [
                  ...ents,
                  ...ents
                    .filter((e) => selSet.has(e.id))
                    .map((e) => ({ ...scaleEntity(e, base, factor), id: createId(e.type) })),
                ],
                true
              );
              appendLog(`SCALE: Copied & scaled ${selSet.size} object(s) by factor ${factor.toFixed(4)}.`, 'info');
            } else {
              updateSpaceEntities(
                (ents) =>
                  ents.map((e) =>
                    selSet.has(e.id) && !isLayerLocked(e.layerId) ? scaleEntity(e, base, factor) : e
                  ),
                true
              );
              appendLog(`SCALE: Scaled ${selSet.size} object(s) by factor ${factor.toFixed(4)}.`, 'info');
            }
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
            if (c.eraseSource) {
              updateSpaceEntities(
                (ents) =>
                  ents.map((e) =>
                    selSet.has(e.id) && !isLayerLocked(e.layerId)
                      ? { ...mirrorEntity(e, m1, pt), id: e.id }
                      : e
                  ),
                true
              );
              appendLog(`MIRROR: Mirrored ${selSet.size} object(s) (source erased).`, 'info');
            } else {
              updateSpaceEntities(
                (ents) => [
                  ...ents,
                  ...ents
                    .filter((e) => selSet.has(e.id))
                    .map((e) => ({ ...mirrorEntity(e, m1, pt), id: createId(e.type) })),
                ],
                true
              );
              appendLog(`MIRROR: Mirrored ${selSet.size} object(s) (source kept).`, 'info');
            }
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
            const src = spaceEnts.find((e) => e.id === c.targetEntityIds[0]);
            if (src) {
              const effDist = c.throughMode
                ? computeThroughOffsetDistance(src, pickWorld)
                : c.numericParam || 200;
              if (effDist === null || effDist <= 1e-3) {
                appendLog('OFFSET: Pick point is on the source object; pick a side further away.', 'error');
              } else {
                const off = offsetEntity(src, effDist, pickWorld);
                if (off) {
                  updateSpaceEntities((ents) => [...ents, off], true);
                  appendLog(
                    c.throughMode
                      ? `OFFSET: Created parallel entity through point (dist=${effDist.toFixed(1)}).`
                      : `OFFSET: Created parallel entity at distance ${effDist}.`,
                    'info'
                  );
                } else {
                  appendLog('OFFSET: Entity type or distance invalid for offset.', 'error');
                }
              }
            }
            setActiveCommand({ ...c, step: 0, targetEntityIds: [] });
          }
          break;
        }

        case 'TRIM':
        case 'EXTEND': {
          const effectiveOp = c.id === 'TRIM' ? (shiftKey ? 'EXTEND' : 'TRIM') : shiftKey ? 'TRIM' : 'EXTEND';
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog(
              effectiveOp === 'TRIM'
                ? 'TRIM: Click directly on a line, arc, circle, ray, polyline, or rectangle edge to trim.'
                : 'EXTEND: Click near the end of a line, arc, or open polyline to extend.',
              'error'
            );
            break;
          }
          if (isLayerLocked(hit.layerId)) {
            appendLog(`${effectiveOp}: Entity is on a locked layer.`, 'error');
            break;
          }
          if (effectiveOp === 'TRIM') {
            if (hit.type === 'line') {
              const trimmed = trimLineAtPick(hit, pickWorld, visibleEntities, doc.blocks);
              if (trimmed) {
                updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...trimmed], true);
                appendLog('TRIM: Segment trimmed at intersection.', 'info');
              } else {
                appendLog('TRIM: No intersecting cutting edge found on this line.', 'error');
              }
            } else if (hit.type === 'arc') {
              const trimmed = trimArcAtPick(hit, pickWorld, visibleEntities, doc.blocks);
              if (trimmed) {
                updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...trimmed], true);
                appendLog('TRIM: Arc trimmed at intersection.', 'info');
              } else {
                appendLog('TRIM: No intersecting cutting edge found on this arc.', 'error');
              }
            } else if (hit.type === 'circle') {
              const trimmed = trimCircleAtPick(hit, pickWorld, visibleEntities, doc.blocks);
              if (trimmed) {
                updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...trimmed], true);
                appendLog('TRIM: Circle trimmed at intersection.', 'info');
              } else {
                appendLog('TRIM: Need at least 2 intersection points on circle to trim.', 'error');
              }
            } else if (hit.type === 'xline' || hit.type === 'ray') {
              const trimmed = trimXLineOrRayAtPick(hit, pickWorld, visibleEntities, doc.blocks);
              if (trimmed) {
                updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...trimmed], true);
                appendLog(`TRIM: ${hit.type.toUpperCase()} trimmed at intersection.`, 'info');
              } else {
                appendLog(`TRIM: No intersecting cutting edge found on this ${hit.type}.`, 'error');
              }
            } else if (hit.type === 'polyline') {
              const trimmed = trimPolylineAtPick(hit, pickWorld, visibleEntities, doc.blocks);
              if (trimmed) {
                updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...trimmed], true);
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
                  updateSpaceEntities(
                    (ents) => [
                      ...ents.filter((e) => e.id !== hit.id),
                      ...explodedLines.filter((s) => s.id !== bestSeg!.id),
                      ...trimmed,
                    ],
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
          } else {
            if (hit.type === 'line') {
              const extended = extendLineToBoundary(hit, pickWorld, visibleEntities, doc.blocks);
              if (extended) {
                updateSpaceEntities((ents) => ents.map((e) => (e.id === hit.id ? extended : e)), true);
                appendLog('EXTEND: Line extended to boundary.', 'info');
              } else {
                appendLog('EXTEND: No boundary edge found in extension direction.', 'error');
              }
            } else if (hit.type === 'arc') {
              const extended = extendArcToBoundary(hit, pickWorld, visibleEntities, doc.blocks);
              if (extended) {
                updateSpaceEntities((ents) => ents.map((e) => (e.id === hit.id ? extended : e)), true);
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
                updateSpaceEntities(
                  (ents) => ents.map((e) => (e.id === hit.id ? { ...hit, points: nextPts } : e)),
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
                  updateSpaceEntities(
                    (ents) => [
                      ...ents.filter((e) => e.id !== hit.id),
                      ...explodedLines.map((s) => (s.id === bestSeg!.id ? extended : s)),
                    ],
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
            const ent1 = spaceEnts.find((e) => e.id === c.targetEntityIds[0]);
            const segIdx1 = c.compoundSegIndices?.[0] ?? -1;
            const pick1 = c.pickPoints?.[0];
            if (!ent1) {
              setActiveCommand(null);
              break;
            }
            const sameEntitySameEdge = ent1.id === hit.id && segIdx1 === pickedInfo.segIdx;
            if (sameEntitySameEdge) {
              appendLog(`${c.id}: Second edge must be distinct from the first edge.`, 'error');
              if (c.multiple) {
                setActiveCommand({ ...c, targetEntityIds: [], pickPoints: [], compoundSegIndices: [] });
              } else {
                setActiveCommand(null);
              }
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
                updateSpaceEntities((ents) => {
                  const replacedIds = new Set([ent1.id, hit.id]);
                  const nextEnts = ents.filter((e) => !replacedIds.has(e.id));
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
                  return nextEnts;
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
                updateSpaceEntities((ents) => {
                  const replacedIds = new Set([ent1.id, hit.id]);
                  const nextEnts = ents.filter((e) => !replacedIds.has(e.id));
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
                  return nextEnts;
                }, true);
                appendLog(`CHAMFER: Created chamfer bevel (D1=${c.numericParam}, D2=${c.numericParam2}).`, 'info');
              } else {
                appendLog('CHAMFER: Lines are parallel or chamfer distance exceeds edge length.', 'error');
              }
            }
            if (c.multiple) {
              setActiveCommand({ ...c, targetEntityIds: [], pickPoints: [], compoundSegIndices: [] });
            } else {
              setActiveCommand(null);
            }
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
            updateSpaceEntities(
              (ents, prev) =>
                ents.map((e) =>
                  !isLayerLocked(e.layerId) && entityIntersectsBox(e, box, prev.blocks)
                    ? stretchEntity(e, box, delta)
                    : e
                ),
              true
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'BREAK': {
          if (c.breakTwoPoint) {
            if (c.targetEntityIds.length === 0) {
              const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
              if (!hit) {
                appendLog('BREAK (2P): Click on a line, arc, circle, rect, or polyline for 1st break point.', 'error');
                break;
              }
              if (isLayerLocked(hit.layerId)) {
                appendLog('BREAK: Entity is on a locked layer.', 'error');
                break;
              }
              const breakPt1 =
                snap && dist(pickWorld, snap.point) <= pickTol * 1.6 ? snap.point : pickWorld;
              setActiveCommand({ ...c, targetEntityIds: [hit.id], pickPoints: [breakPt1] });
              break;
            }
            const src = spaceEnts.find((e) => e.id === c.targetEntityIds[0]);
            if (!src) {
              setActiveCommand({ ...c, targetEntityIds: [], pickPoints: [] });
              break;
            }
            const breakPt2 =
              snap && dist(pickWorld, snap.point) <= pickTol * 1.6 ? snap.point : pickWorld;
            const p1 = c.pickPoints?.[0] ?? breakPt2;
            const broken = breakEntityBetweenPoints(src, p1, breakPt2, doc.blocks);
            if (broken) {
              updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== src.id), ...broken], true);
              appendLog(`BREAK (2P): Removed gap from ${src.type}.`, 'info');
              setActiveCommand(null);
            } else {
              appendLog('BREAK (2P): Second point must differ from first point on the same entity.', 'error');
            }
            break;
          }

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
            updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...broken], true);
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
          const mode = c.lengthenMode || 'delta';
          const val = c.numericParam;
          if (mode === 'delta' && Math.abs(val) < 1e-4) {
            appendLog('LENGTHEN: Delta cannot be zero.', 'error');
            break;
          }
          if (mode !== 'delta' && val <= 0) {
            appendLog(`LENGTHEN: ${mode === 'total' ? 'Total length' : 'Percentage'} must be positive.`, 'error');
            break;
          }
          const lengthened = lengthenEntityAdvanced(hit, pickWorld, mode, val);
          if (lengthened) {
            updateSpaceEntities((ents) => ents.map((e) => (e.id === hit.id ? lengthened : e)), true);
            appendLog(
              mode === 'delta'
                ? `LENGTHEN: Adjusted ${hit.type} by ${val >= 0 ? '+' : ''}${val}.`
                : mode === 'total'
                  ? `LENGTHEN: Set ${hit.type} total length to ${val}.`
                  : `LENGTHEN: Scaled ${hit.type} length to ${val}%.`,
              'info'
            );
          } else {
            appendLog('LENGTHEN: Pick a Line, Arc, or open Polyline with valid target length > 0.', 'error');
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
            updateSpaceEntities((ents) => [...ents.filter((e) => e.id !== hit.id), ...parts], true);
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
            updateSpaceEntities(
              (ents) =>
                ents.map((e) => {
                  if (!selSet.has(e.id) || isLayerLocked(e.layerId)) return e;
                  let transformed = rotateEntity(e, s1, rotAng);
                  if (Math.abs(scaleFac - 1) > 1e-6) {
                    transformed = scaleEntity(transformed, s1, scaleFac);
                  }
                  return translateEntity(transformed, shift);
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
            updateSpaceEntities((ents) => ents.filter((e) => e.id !== hit.id), true);
            appendLog(`ERASE: Deleted ${hit.type}.`, 'info');
          } else if (!hit) {
            appendLog('ERASE: No object at pick point.', 'info');
          }
          break;
        }

        case 'TEXTEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, Math.max(pickTol, 14 / Math.max(1e-5, effCam.zoom)), doc.blocks);
          if (
            hit &&
            (hit.type === 'text' ||
              hit.type === 'mtext' ||
              hit.type === 'attdef' ||
              hit.type === 'leader' ||
              hit.type === 'dimension')
          ) {
            setSelectedIds(new Set([hit.id]));
            setActiveCommand(null);
            openEditTextForEntity(hit);
          } else {
            appendLog('TEXTEDIT: Click directly on a text, multiline text, attribute, leader, or dimension.', 'error');
          }
          break;
        }

        // --- DIMENSION COMMANDS ---
        case 'DIMLINEAR':
        case 'DIMALIGNED': {
          if (c.points.length === 0 && c.dimSelectObj) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            const edge = hit ? getPickableEdgeEndpoints(hit, pickWorld, doc.blocks) : null;
            if (!edge) {
              appendLog(`${c.id}: Click directly on a Line, Arc, Polyline, Rectangle, or Polygon edge.`, 'error');
              break;
            }
            setActiveCommand({ ...c, points: [edge.p1, edge.p2], refs: [null, null], dimSelectObj: false });
            break;
          }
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
            updateSpaceEntities((ents) => [...ents, newDim], true);
            setLastLinearDim(newDim);
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMCONTINUE':
        case 'DIMBASELINE': {
          const baseDim =
            lastLinearDim ||
            [...spaceEnts]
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
          const activeDimSt =
            doc.dimStyles.find((s) => s.id === (baseDim.styleId || doc.activeDimStyleId)) ||
            doc.dimStyles[0];
          const baselineStep = Math.max(
            20,
            (activeDimSt?.baselineSpacing ?? Math.max(150, (activeDimSt?.textHeight ?? 180) * 2.5)) *
              (activeDimSt?.overallScale ?? 1)
          );
          let nextTextPos: Point2D;
          if (baseDim.subtype === 'linear') {
            const axis = baseGeom.linearAxis || baseDim.linearAxis || 'horizontal';
            if (axis === 'vertical') {
              const signX = Math.sign(bd1.x - baseDim.p1.x) || 1;
              nextTextPos = {
                x: bd1.x + (isCont ? 0 : signX * baselineStep),
                y: (newP1.y + pt.y) / 2,
              };
            } else {
              const signY = Math.sign(bd1.y - baseDim.p1.y) || 1;
              nextTextPos = {
                x: (newP1.x + pt.x) / 2,
                y: bd1.y + (isCont ? 0 : signY * baselineStep),
              };
            }
          } else {
            const midNew = midpoint(newP1, pt);
            const u = normalize(sub(pt, newP1));
            let n = perp(u);
            if (dot(n, sub(bd1, baseDim.p1)) < 0) n = scaleVec(n, -1);
            const baseOff = Math.max(200, Math.abs(dot(sub(bd1, baseDim.p1), n)));
            const totalOff = isCont ? baseOff : baseOff + baselineStep;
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
          updateSpaceEntities((ents) => [...ents, newDim], true);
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
            updateSpaceEntities((ents) => [...ents, newDim], true);
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMRADIUS':
        case 'DIMDIAMETER':
        case 'DIMARC': {
          if (c.points.length === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, Math.max(pickTol, 14 / Math.max(1e-5, effCam.zoom)), doc.blocks);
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
            updateSpaceEntities((ents) => [...ents, newDim], true);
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
            updateSpaceEntities((ents) => [...ents, newDim], true);
            setActiveCommand(null);
          }
          break;
        }

        case 'LEADER':
        case 'MLEADER': {
          const isMulti = c.id === 'MLEADER';
          const draft = leaderDraftOptsRef.current;
          if (
            draft.placementOrder === 'content_first' &&
            c.points.length === 0 &&
            c.pendingLeaderText === undefined &&
            draft.contentType !== 'none'
          ) {
            setLeaderEditorState({
              mode: 'create',
              isMulti,
              contentFirstAnchor: pt,
              initialText: draft.contentType === 'block' ? 'A1' : draft.defaultText,
              initialOptions: draft,
              initialSide: draft.textSide === 'left' ? 'left' : 'right',
            });
            break;
          }
          const angledPt =
            c.points.length === 1 && draft.leaderAnglePreset !== null && draft.leaderAnglePreset !== undefined
              ? snapPointToAnglePreset(c.points[0], pt, draft.leaderAnglePreset)
              : pt;
          const nextPts = [...c.points, angledPt];
          const shouldFinishNow = draft.maxPoints >= 2 && nextPts.length >= draft.maxPoints;
          if (shouldFinishNow) {
            const normalizedPts = buildLeaderPointsFromPicks(nextPts, draft);
            if (draft.contentType === 'none' || c.pendingLeaderText !== undefined) {
              const created: LeaderEntity = {
                ...baseProps,
                id: createId('lead'),
                type: 'leader',
                points: normalizedPts,
                text: draft.contentType === 'none' ? '' : c.pendingLeaderText || '',
                textHeight: draft.textHeight,
                isMulti,
                ...applyOptionsToLeaderFields(draft),
              };
              updateSpaceEntities((ents) => [...ents, created], true);
              appendLog(`${c.id}: Placed ${isMulti ? 'multileader' : 'leader'}.`, 'info');
            } else {
              const side = resolveLeaderLandingSide({ points: normalizedPts, textSide: draft.textSide });
              setLeaderEditorState({
                mode: 'create',
                isMulti,
                points: normalizedPts,
                initialText: draft.contentType === 'block' ? 'A1' : draft.defaultText,
                initialOptions: draft,
                initialSide: side,
              });
            }
            setActiveCommand(null);
          } else {
            setActiveCommand({ ...c, points: nextPts });
          }
          break;
        }

        case 'ZOOM_WINDOW': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const container = containerRef.current;
            const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId);
            const activeVp = lay && !lay.isModel && activeViewportIdRef.current
              ? lay.viewports.find((v) => v.id === activeViewportIdRef.current)
              : null;
            if (activeVp && lay) {
              if (activeVp.locked) {
                appendLog(`ZOOM: Viewport "${activeVp.name || 'Viewport'}" is locked — unlock viewport to zoom.`, 'error');
              } else {
                const w = Math.max(1, Math.abs(pt.x - c.points[0].x));
                const h = Math.max(1, Math.abs(pt.y - c.points[0].y));
                const mc = { x: (c.points[0].x + pt.x) / 2, y: (c.points[0].y + pt.y) / 2 };
                const ms = Math.max(1e-6, Math.min(activeVp.width / w, activeVp.height / h) * 0.92);
                updateDocument(
                  (prev) => ({
                    ...prev,
                    layouts: prev.layouts.map((l) =>
                      l.id === lay.id
                        ? {
                            ...l,
                            viewports: l.viewports.map((v) =>
                              v.id === activeVp.id ? { ...v, modelCenter: mc, modelScale: ms } : v
                            ),
                          }
                        : l
                    ),
                  }),
                  true
                );
              }
            } else if (container) {
              const rect = container.getBoundingClientRect();
              const w = Math.max(1, Math.abs(pt.x - c.points[0].x));
              const h = Math.max(1, Math.abs(pt.y - c.points[0].y));
              const zoom = Math.min(rect.width / w, rect.height / h) * 0.92;
              const cx = (c.points[0].x + pt.x) / 2;
              const cy = (c.points[0].y + pt.y) / 2;
              const nextCam = { zoom, panX: rect.width / 2 - cx * zoom, panY: rect.height / 2 + cy * zoom };
              animateCameraTo(nextCam, { durationMs: 220 });
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'SELECTSIMILAR': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit) {
            const matched = matchSimilarEntities(
              [hit],
              visibleEntities,
              doc.settings.selectSimilarSettings,
              doc.layers
            );
            const expanded = expandSelectionIdsWithGroups(
              matched.map((e) => e.id),
              doc.groups,
              doc.settings.pickStyleGroup !== false
            );
            const next = new Set(shiftKey ? selectedIdsRef.current : []);
            expanded.forEach((id) => next.add(id));
            selectedIdsRef.current = next;
            setSelectedIds(next);
            appendLog(
              `SELECTSIMILAR: Selected ${expanded.size} similar ${hit.type.toUpperCase()} object(s).`,
              'command'
            );
            setActiveCommand(null);
          } else {
            appendLog('SELECTSIMILAR: Click directly on a sample object.', 'error');
          }
          break;
        }

        case 'FENCE':
        case 'WPOLYGON':
        case 'CPOLYGON': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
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

        case 'MEASURERADIUS': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
            const radStr = formatDualLength(hit.radius, doc.settings);
            const diaStr = formatDualLength(hit.radius * 2, doc.settings);
            const summary = `Radius = ${radStr} | Diameter = ${diaStr}`;
            appendLog(`MEASURERADIUS: ${summary}`, 'info');
            setMeasureCopied(false);
            setMeasureResult({
              title: 'Measure Radius & Diameter',
              metrics: [
                { label: 'Radius', value: radStr },
                { label: 'Diameter', value: diaStr },
              ],
              copyText: summary,
            });
            setActiveCommand(null);
          } else {
            appendLog('MEASURERADIUS: Click directly on a Circle or Arc.', 'error');
          }
          break;
        }

        case 'MEASUREANGLE': {
          if (c.points.length < 2) {
            setActiveCommand({ ...c, points: [...c.points, pt] });
          } else {
            const vertex = c.points[0];
            const r1 = c.points[1];
            const a1 = Math.atan2(r1.y - vertex.y, r1.x - vertex.x);
            const a2 = Math.atan2(pt.y - vertex.y, pt.x - vertex.x);
            let degDiff = Math.abs(radToDeg(a2 - a1)) % 360;
            if (degDiff > 180) degDiff = 360 - degDiff;
            const angStr = formatAngleValue(degDiff, doc.settings);
            const reflexStr = formatAngleValue(360 - degDiff, doc.settings);
            const summary = `Angle = ${angStr} (Reflex = ${reflexStr})`;
            appendLog(`MEASUREANGLE: ${summary}`, 'info');
            setMeasureCopied(false);
            setMeasureResult({
              title: 'Measure Angle',
              metrics: [
                { label: 'Interior Angle', value: angStr },
                { label: 'Reflex Angle', value: reflexStr },
              ],
              copyText: summary,
            });
            setActiveCommand(null);
          }
          break;
        }

        case 'UCS': {
          updateDocument(
            (prev) => ({
              ...prev,
              activeUcsName: 'Custom',
              settings: {
                ...prev.settings,
                ucsOrigin: { x: pt.x, y: pt.y },
              },
            }),
            true
          );
          scheduleCanvasRender();
          appendLog(`UCS: Origin moved to (${pt.x.toFixed(2)}, ${pt.y.toFixed(2)}).`, 'info');
          setActiveCommand(null);
          break;
        }

        case 'REFEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit?.type === 'blockref') {
            openSystemModal('bedit', { blockName: hit.blockName });
            setActiveCommand(null);
          } else {
            appendLog('REFEDIT: Click directly on a Block Reference.', 'error');
          }
          break;
        }

        case 'REVCLOUD': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const cloud = buildRevisionCloudEntity(
              c.points[0],
              pt,
              baseProps.layerId,
              c.numericParam > 1 ? c.numericParam : undefined
            );
            updateSpaceEntities((ents) => [...ents, { ...baseProps, ...cloud }], true);
            appendLog('REVCLOUD: Created scalloped revision cloud.', 'info');
            setActiveCommand(null);
          }
          break;
        }

        case 'WIPEOUT': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
          break;
        }

        case 'TABLE': {
          const rows = Math.max(1, Math.round(c.numericParam || 4));
          const cols = Math.max(1, Math.round(c.numericParam2 || 3));
          const styleHeight =
            doc.textStyles.find((s) => s.id === doc.activeTextStyleId)?.height ||
            doc.textStyles[0]?.height ||
            48;
          const tbl = buildTableEntity(pt, rows, cols, 360, 120, Math.max(12, Math.min(80, styleHeight)), baseProps.layerId);
          updateSpaceEntities((ents) => [...ents, { ...baseProps, ...tbl }], true);
          appendLog(`TABLE: Inserted ${rows}×${cols} schedule table.`, 'info');
          setActiveCommand(null);
          break;
        }

        case 'CENTERMARK': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
            const marks = buildCenterMarkEntities(hit, baseProps.layerId);
            updateSpaceEntities((ents) => [...ents, ...marks], true);
            appendLog(`CENTERMARK: Added center mark to ${hit.type}.`, 'info');
          } else {
            appendLog('CENTERMARK: Click directly on a Circle or Arc.', 'error');
          }
          break;
        }

        case 'CENTERLINE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit || hit.type !== 'line') {
            appendLog('CENTERLINE: Click directly on a Line segment.', 'error');
            break;
          }
          if (c.targetEntityIds.length === 0) {
            setActiveCommand({ ...c, targetEntityIds: [hit.id] });
          } else {
            const first = spaceEnts.find((e): e is LineEntity => e.id === c.targetEntityIds[0] && e.type === 'line');
            if (!first || first.id === hit.id) {
              appendLog('CENTERLINE: Pick a second distinct line segment.', 'error');
              setActiveCommand({ ...c, targetEntityIds: [] });
              break;
            }
            const cl = buildCenterLineEntity(first, hit, baseProps.layerId);
            updateSpaceEntities((ents) => [...ents, cl], true);
            appendLog('CENTERLINE: Added symmetric centerline.', 'info');
            setActiveCommand({ ...c, targetEntityIds: [] });
          }
          break;
        }

        case 'MATCHPROP': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (!hit) {
            appendLog('MATCHPROP: Click directly on an entity.', 'error');
            break;
          }
          if (c.targetEntityIds.length === 0) {
            setActiveCommand({ ...c, targetEntityIds: [hit.id] });
            appendLog(`MATCHPROP: Source "${hit.type}" picked. Click target objects to apply properties.`, 'info');
          } else {
            const src = spaceEnts.find((e) => e.id === c.targetEntityIds[0]);
            if (!src) {
              setActiveCommand(null);
              break;
            }
            if (isLayerLocked(hit.layerId)) {
              appendLog('MATCHPROP: Target entity is on a locked layer.', 'error');
              break;
            }
            updateSpaceEntities(
              (ents) => ents.map((e) => (e.id === hit.id ? applyMatchPropertiesToEntity(src, e) : e)),
              true
            );
            appendLog(`MATCHPROP: Copied properties to ${hit.type}.`, 'info');
          }
          break;
        }

        case 'CALIBRATE': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else if (c.points.length === 1) {
            const d = dist(c.points[0], pt);
            if (d < 1e-4) {
              appendLog('CALIBRATE: Second reference point must be distinct from the first point.', 'error');
              break;
            }
            setActiveCommand({ ...c, points: [c.points[0], pt] });
            appendLog(
              `CALIBRATE: Measured distance = ${formatDualLength(d, doc.settings)}. Type the true real-world distance and press Enter.`,
              'command'
            );
          }
          break;
        }

        case 'ATTDEF': {
          openSystemModal('attdef', { attdefPoint: pt });
          setActiveCommand(null);
          break;
        }

        case 'EATTEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit?.type === 'blockref') {
            openSystemModal('eattedit', { entityId: hit.id });
            setActiveCommand(null);
          } else {
            appendLog('EATTEDIT: Click on an inserted Block Reference.', 'error');
          }
          break;
        }

        case 'HATCHEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit?.type === 'hatch') {
            openSystemModal('hatchedit', { entityId: hit.id });
            setActiveCommand(null);
          } else {
            appendLog('HATCHEDIT: Click directly on a Hatch pattern.', 'error');
          }
          break;
        }

        case 'TABLEEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit?.type === 'table') {
            openSystemModal('tableedit', { entityId: hit.id });
            setActiveCommand(null);
          } else {
            appendLog('TABLEEDIT: Click directly on a Table.', 'error');
          }
          break;
        }

        case 'ADD_LEADER': {
          if (c.targetEntityIds.length === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
            if (hit?.type === 'leader') {
              setActiveCommand({ ...c, targetEntityIds: [hit.id] });
              appendLog('ADD_LEADER: Leader picked. Click new arrow tip location(s), press ESC when done.', 'command');
            } else {
              appendLog('ADD_LEADER: Click on an existing Leader / Multileader first.', 'error');
            }
          } else {
            const targetId = c.targetEntityIds[0];
            updateSpaceEntities(
              (ents, prev) =>
                ents.map((e) => (e.id === targetId && e.type === 'leader' ? addSmartBranchToLeader(e, pt, prev) : e)),
              true
            );
            appendLog('ADD_LEADER: Added new leader branch arm.', 'info');
          }
          break;
        }

        case 'REMOVE_LEADER': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, doc.blocks);
          if (hit?.type === 'leader') {
            const branches = hit.branches || [];
            if (branches.length === 0) {
              appendLog('REMOVE_LEADER: This leader has no secondary branches left to remove.', 'info');
              break;
            }
            const closest = findClosestLeaderBranch(hit, pickWorld, currentDoc);
            const bestIdx = closest ? closest.branchIndex : branches.length - 1;
            updateSpaceEntities(
              (ents) => ents.map((e) => (e.id === hit.id && e.type === 'leader' ? removeBranchFromLeader(e, bestIdx) : e)),
              true
            );
            appendLog(`REMOVE_LEADER: Removed branch arm #${bestIdx + 1}.`, 'info');
          } else {
            appendLog('REMOVE_LEADER: Click near a Multileader branch arm.', 'error');
          }
          break;
        }

        case 'MLEADER_ALIGN': {
          if (c.step >= 1) {
            const selSet = new Set(c.selectedIdsAtStart);
            const axis: 'vertical' | 'horizontal' = c.textParam === 'horizontal' ? 'horizontal' : 'vertical';
            const spacing = Math.max(0, c.numericParam || 0);
            let count = 0;
            updateSpaceEntities((ents) => {
              const targets = ents.filter((e): e is LeaderEntity => e.type === 'leader' && selSet.has(e.id));
              if (targets.length < 2) return ents;
              count = targets.length;
              const aligned = alignLeaderEntities(targets, pt, axis, spacing);
              const byId = new Map(aligned.map((a) => [a.id, a]));
              return ents.map((e) => byId.get(e.id) || e);
            }, true);
            appendLog(
              `MLEADER_ALIGN: Aligned ${count} leader(s) ${axis === 'vertical' ? 'vertically' : 'horizontally'}${spacing > 0 ? ` (spacing ${spacing})` : ''}.`,
              'info'
            );
            setActiveCommand(null);
          }
          break;
        }

        case 'MLEADER_COLLECT': {
          if (c.step >= 1) {
            const selSet = new Set(c.selectedIdsAtStart);
            const sep: LeaderCollectSeparator =
              c.textParam === 'comma' ? 'comma' : c.textParam === 'space' ? 'space' : 'newline';
            let mergedId: string | null = null;
            let count = 0;
            updateSpaceEntities((ents, prev) => {
              const targets = ents.filter((e): e is LeaderEntity => e.type === 'leader' && selSet.has(e.id));
              const res = collectLeaderEntities(targets, pt, sep, prev);
              if (!res) return ents;
              count = targets.length;
              mergedId = res.merged.id;
              const removeSet = new Set(res.removedIds);
              return ents.filter((e) => !removeSet.has(e.id)).map((e) => (e.id === res.merged.id ? res.merged : e));
            }, true);
            if (mergedId) {
              setSelectedIds(new Set([mergedId]));
              appendLog(`MLEADER_COLLECT: Collected ${count} leaders into one multileader.`, 'info');
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'MARKUP_CALLOUT':
        case 'MARKUP_FREEHAND': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
          break;
        }

        case 'MARKUP_HIGHLIGHT': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const p0 = c.points[0];
            const boundary: Point2D[] = [
              { x: Math.min(p0.x, pt.x), y: Math.min(p0.y, pt.y) },
              { x: Math.max(p0.x, pt.x), y: Math.min(p0.y, pt.y) },
              { x: Math.max(p0.x, pt.x), y: Math.max(p0.y, pt.y) },
              { x: Math.min(p0.x, pt.x), y: Math.max(p0.y, pt.y) },
            ];
            const hl: HatchEntity = {
              ...baseProps,
              id: createId('mkhl'),
              type: 'hatch',
              boundary,
              pattern: 'SOLID',
              scale: 1,
              angle: 0,
              color: '#facc15',
              transparency: 65,
              isMarkup: true,
              markupStatus: 'open',
              markupAuthor: currentDoc.metadata.author || 'Reviewer',
            };
            updateSpaceEntities((ents) => [...ents, hl], true);
            appendLog('MARKUP_HIGHLIGHT: Created translucent highlight region.', 'info');
            setActiveCommand(null);
          }
          break;
        }

        case 'MARKUP_STAMP': {
          const defaultStamp = c.textParam || 'APPROVED';
          setTextModalPrompt({
            title: 'Markup Review Stamp',
            defaultVal: defaultStamp,
            hint: 'e.g. APPROVED, REVISED, HOLD, AS-BUILT',
            onConfirm: (stampTxt) => {
              const clean = (stampTxt || defaultStamp).trim().toUpperCase();
              updateSpaceEntities(
                (ents, prev) => {
                  const styleHeight =
                    prev.textStyles.find((s) => s.id === prev.activeTextStyleId)?.height || 220;
                  return [
                    ...ents,
                    {
                      ...baseProps,
                      id: createId('mkst'),
                      type: 'text',
                      position: pt,
                      text: `[${clean}]`,
                      height: styleHeight * 1.25,
                      rotation: 0,
                      align: 'center',
                      styleId: prev.activeTextStyleId || 'txt_standard',
                      color: '#ef4444',
                      isMarkup: true,
                      markupStatus: 'open',
                      markupAuthor: prev.metadata.author || 'Reviewer',
                      markupNote: `Stamp: ${clean}`,
                    },
                  ];
                },
                true
              );
              appendLog(`MARKUP_STAMP: Placed [${clean}] stamp.`, 'info');
            },
          });
          setActiveCommand(null);
          break;
        }

        case 'DONUT': {
          const donut = buildDonutEntity(
            pt,
            c.numericParam || 200,
            c.numericParam2 || 500,
            baseProps
          );
          updateSpaceEntities((ents) => [...ents, donut], true);
          appendLog(
            `DONUT: Placed ring (ID=${c.numericParam || 200}, OD=${c.numericParam2 || 500}). Click next center or Esc.`,
            'info'
          );
          break;
        }

        case '3DPOLY': {
          setActiveCommand({ ...c, points: [...c.points, pt] });
          appendLog(`3DPOLY: Vertex ${c.points.length + 1} recorded (Z=${((c.points.length) * (c.numericParam || 0)).toFixed(1)}). Enter to finish.`, 'info');
          break;
        }

        case 'SOLID': {
          const nextPts = [...c.points, pt];
          if (nextPts.length >= 4) {
            const solidPoly = build2DSolidEntity(nextPts, baseProps);
            updateSpaceEntities((ents) => [...ents, solidPoly], true);
            appendLog('SOLID: Placed 4-point filled 2D solid.', 'info');
            setActiveCommand(null);
          } else {
            setActiveCommand({ ...c, points: nextPts });
          }
          break;
        }

        case 'BREAKLINE': {
          if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const brk = buildBreaklinePolyline(c.points[0], pt, c.numericParam || 150, baseProps);
            updateSpaceEntities((ents) => [...ents, brk], true);
            appendLog('BREAKLINE: Created architectural breakline symbol.', 'info');
            setActiveCommand(null);
          }
          break;
        }

        case 'DIVIDE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog('DIVIDE: Click a curve/line/circle/arc to divide.', 'error'); break; }
          const n = Math.max(2, Math.round(c.numericParam || 4));
          const pts = divideEntityBySegments(hit, n, baseProps);
          if (pts.length > 0) {
            updateSpaceEntities((ents) => [...ents, ...pts], true);
            appendLog(`DIVIDE: Placed ${pts.length} Point nodes (${n} equal segments).`, 'info');
          }
          setActiveCommand(null);
          break;
        }

        case 'MEASURE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog('MEASURE: Click a curve/line/circle/arc to measure.', 'error'); break; }
          const step = Math.max(0.5, c.numericParam || 500);
          const pts = measureEntityBySpacing(hit, step, baseProps);
          if (pts.length > 0) {
            updateSpaceEntities((ents) => [...ents, ...pts], true);
            appendLog(`MEASURE: Placed ${pts.length} Point nodes at spacing ${step}.`, 'info');
          } else {
            appendLog('MEASURE: Entity is shorter than segment spacing.', 'error');
          }
          setActiveCommand(null);
          break;
        }

        case 'REGION': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog('REGION: Click a closed boundary.', 'error'); break; }
          const poly = extractClosedEntityPolygon(hit);
          if (poly && poly.length >= 3) {
            updateSpaceEntities(
              (ents) =>
                ents.map((e) =>
                  e.id === hit.id
                    ? { ...baseProps, id: e.id, type: 'polyline', points: poly, closed: true }
                    : e
                ),
              true
            );
            appendLog('REGION: Converted closed loop into a 2D Region.', 'info');
          } else {
            appendLog('REGION: Selected object does not form a closed region.', 'error');
          }
          setActiveCommand(null);
          break;
        }

        case 'PEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit && (hit.type === 'polyline' || hit.type === 'line' || hit.type === 'rect' || hit.type === 'polygon')) {
            setSelectedIds(new Set([hit.id]));
            setActiveCommand(null);
            openSystemModal('pedit', { entityId: hit.id });
          } else {
            appendLog('PEDIT: Pick a Polyline, Line, Rectangle, or Polygon.', 'error');
          }
          break;
        }

        case 'SPLINEDIT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type === 'spline') {
            setSelectedIds(new Set([hit.id]));
            setActiveCommand(null);
            openSystemModal('splinedit', { entityId: hit.id });
          } else {
            appendLog('SPLINEDIT: Pick a Spline entity.', 'error');
          }
          break;
        }

        case 'ARRAYPOLAR': {
          if (c.step === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
            if (!hit) { appendLog('ARRAYPOLAR: Click object to pattern radially.', 'error'); break; }
            setSelectedIds(new Set([hit.id]));
            setActiveCommand({ ...c, step: 1, selectedIdsAtStart: [hit.id] });
            appendLog('ARRAYPOLAR: Click center point of polar array.', 'command');
          } else {
            setPendingArrayCenter(pt);
            setActiveCommand(null);
            openSystemModal('polar_array');
          }
          break;
        }

        case 'ARRAYPATH': {
          if (c.selectedIdsAtStart.length === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
            if (!hit) { appendLog('ARRAYPATH: Click source object first.', 'error'); break; }
            setSelectedIds(new Set([hit.id]));
            setActiveCommand({ ...c, selectedIdsAtStart: [hit.id] });
            appendLog('ARRAYPATH: Now click the path curve (Line, Polyline, Spline, Arc, or Circle).', 'command');
          } else {
            const pathEnt = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
            if (!pathEnt) { appendLog('ARRAYPATH: Click a path curve entity.', 'error'); break; }
            const selSet = new Set(c.selectedIdsAtStart);
            const sources = spaceEnts.filter((e) => selSet.has(e.id));
            const clones = buildPathArrayEntities(sources, pathEnt, Math.max(2, c.numericParam || 6), true);
            if (clones.length > 0) {
              updateSpaceEntities((ents) => [...ents, ...clones], true);
              appendLog(`ARRAYPATH: Placed ${clones.length} object(s) aligned along path curve.`, 'info');
            } else {
              appendLog('ARRAYPATH: Could not generate path copies on selected curve.', 'error');
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'BLEND': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog('BLEND: Click an open line, arc, polyline, or spline.', 'error'); break; }
          if (c.targetEntityIds.length === 0) {
            setActiveCommand({ ...c, targetEntityIds: [hit.id] });
            appendLog('BLEND: Now click the 2nd open curve.', 'command');
          } else {
            const first = spaceEnts.find((e) => e.id === c.targetEntityIds[0]);
            if (first && first.id !== hit.id) {
              const blended = buildBlendCurveBetweenEntities(first, hit, baseProps);
              if (blended) {
                updateSpaceEntities((ents) => [...ents, blended], true);
                appendLog('BLEND: Created smooth tangent spline bridging both open curves.', 'info');
              } else {
                appendLog('BLEND: Selected entities must be open curves (Line, Arc, open Polyline/Spline).', 'error');
              }
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'BREAKATPOINT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit || isLayerLocked(hit.layerId)) {
            appendLog('BREAKATPOINT: Click an unlocked object at the exact split point.', 'error');
            break;
          }
          const parts = breakAtSinglePoint(hit, pt);
          if (parts && parts.length >= 2) {
            updateSpaceEntities((ents) => ents.flatMap((e) => (e.id === hit.id ? parts : [e])), true);
            appendLog(`BREAKATPOINT: Split ${hit.type.toUpperCase()} into ${parts.length} segments.`, 'info');
          } else {
            appendLog('BREAKATPOINT: Could not split entity at picked location.', 'error');
          }
          setActiveCommand(null);
          break;
        }

        case 'REVERSE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit || isLayerLocked(hit.layerId)) break;
          updateSpaceEntities((ents) => ents.map((e) => (e.id === hit.id ? reverseEntityVertices(e) : e)), true);
          appendLog(`REVERSE: Reversed vertex direction on ${hit.type.toUpperCase()}.`, 'info');
          setActiveCommand(null);
          break;
        }

        case 'SETBYLAYER': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit || isLayerLocked(hit.layerId)) break;
          updateSpaceEntities((ents) => ents.map((e) => (e.id === hit.id ? setEntityByLayerProps(e) : e)), true);
          appendLog('SETBYLAYER: Reset object properties to BYLAYER.', 'info');
          setActiveCommand(null);
          break;
        }

        case 'BURST': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type === 'blockref' && !isLayerLocked(hit.layerId)) {
            updateSpaceEntities((ents, prev) => {
              const burst = burstBlockReferenceEntities(hit, prev.blocks);
              return ents.flatMap((e) => (e.id === hit.id ? burst : [e]));
            }, true);
            appendLog(`BURST: Exploded block "${hit.blockName}" preserving attribute text.`, 'info');
            setActiveCommand(null);
          } else {
            appendLog('BURST: Click an unlocked Block Reference.', 'error');
          }
          break;
        }

        case 'ARCTEXT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type !== 'arc') {
            appendLog('ARCTEXT: Click an Arc entity first.', 'error');
            break;
          }
          const targetArc = hit;
          setTextModalPrompt({
            title: 'Arc-Aligned Text (ARCTEXT)',
            defaultVal: 'CURVED ALIGNMENT',
            hint: 'Text placed radially along the selected arc',
            onConfirm: (txtVal) => {
              const h = currentDoc.textStyles.find((s) => s.id === currentDoc.activeTextStyleId)?.height || 180;
              const items = buildArcAlignedTextEntities(
                targetArc,
                txtVal,
                h,
                h * 0.4,
                baseProps,
                currentDoc.activeTextStyleId || 'txt_standard'
              );
              if (items.length > 0) {
                updateSpaceEntities((ents) => [...ents, ...items], true);
                appendLog(`ARCTEXT: Created ${items.length} curved glyph(s) along arc.`, 'info');
              }
            },
          });
          setActiveCommand(null);
          break;
        }

        case 'TXTEXP': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type === 'text' && !isLayerLocked(hit.layerId)) {
            const polylines = explodeTextEntityToPolylines(hit);
            updateSpaceEntities((ents) => ents.flatMap((e) => (e.id === hit.id ? polylines : [e])), true);
            appendLog(`TXTEXP: Exploded text into ${polylines.length} polyline strokes.`, 'info');
            setActiveCommand(null);
          } else {
            appendLog('TXTEXP: Click a single-line Text entity.', 'error');
          }
          break;
        }

        case 'TOLERANCE': {
          const rows: GdtFrameRow[] =
            pendingGdtFramesRef.current && pendingGdtFramesRef.current.length > 0
              ? pendingGdtFramesRef.current
              : [{ characteristic: '⌖', diameterSymbol: true, toleranceValue: '0.05', materialCondition: 'M', datum1: 'A', datum2: 'B', datum3: 'C' }];
          const ent = buildGdtToleranceEntity(pt, rows, baseProps, currentDoc.activeDimStyleId);
          updateSpaceEntities((ents) => [...ents, ent], true);
          appendLog('TOLERANCE: Placed GD&T Feature Control Frame.', 'info');
          setActiveCommand(null);
          break;
        }

        case 'DIMJOGGED': {
          if (c.targetEntityIds.length === 0) {
            const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
            if (!hit || (hit.type !== 'circle' && hit.type !== 'arc')) {
              appendLog('DIMJOGGED: Click a Circle or Arc.', 'error');
              break;
            }
            setActiveCommand({ ...c, targetEntityIds: [hit.id] });
            appendLog('DIMJOGGED: Click center location override, then dimension text location.', 'command');
          } else if (c.points.length === 0) {
            setActiveCommand({ ...c, points: [pt] });
          } else {
            const target = spaceEnts.find((e) => e.id === c.targetEntityIds[0]);
            if (target && (target.type === 'circle' || target.type === 'arc')) {
              const dim = buildJoggedRadiusDimension(target, c.points[0], pt, baseProps, currentDoc.activeDimStyleId);
              updateSpaceEntities((ents) => [...ents, dim], true);
              appendLog('DIMJOGGED: Created jogged radius dimension.', 'info');
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMBREAK': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type === 'dimension') {
            updateSpaceEntities(
              (ents) =>
                ents.map((e) =>
                  e.id === hit.id && e.type === 'dimension'
                    ? { ...e, dimBreakActive: !e.dimBreakActive }
                    : e
                ),
              true
            );
            appendLog(`DIMBREAK: Toggled dimension break mask (${!hit.dimBreakActive ? 'ON' : 'OFF'}).`, 'info');
            setActiveCommand(null);
          } else {
            appendLog('DIMBREAK: Click a Dimension entity.', 'error');
          }
          break;
        }

        case 'DIMSPACE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type !== 'dimension') {
            appendLog('DIMSPACE: Click a Dimension entity.', 'error');
            break;
          }
          if (c.targetEntityIds.length === 0) {
            setActiveCommand({ ...c, targetEntityIds: [hit.id] });
            appendLog('DIMSPACE: Click 2nd dimension to align spacing (default 250 or type spacing).', 'command');
          } else {
            const d1 = spaceEnts.find((e): e is DimensionEntity => e.id === c.targetEntityIds[0] && e.type === 'dimension');
            if (d1 && d1.id !== hit.id) {
              const spaced = applyDimSpaceToEntities([d1, hit], c.numericParam || 250);
              const map = new Map(spaced.map((d) => [d.id, d]));
              updateSpaceEntities((ents) => ents.map((e) => map.get(e.id) || e), true);
              appendLog(`DIMSPACE: Applied spacing (${c.numericParam || 250}).`, 'info');
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'DIMEDIT_OBLIQUE': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type === 'dimension') {
            const ang = c.numericParam || 30;
            updateSpaceEntities(
              (ents) =>
                ents.map((e) =>
                  e.id === hit.id && e.type === 'dimension' ? { ...e, obliqueAngleDeg: ang } : e
                ),
              true
            );
            appendLog(`DIMEDIT_OBLIQUE: Set extension line obliquing angle to ${ang}°.`, 'info');
            setActiveCommand(null);
          } else {
            appendLog('DIMEDIT_OBLIQUE: Click a Dimension entity.', 'error');
          }
          break;
        }

        case 'DIMINSPECT': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (hit?.type === 'dimension') {
            updateSpaceEntities(
              (ents) =>
                ents.map((e) =>
                  e.id === hit.id && e.type === 'dimension'
                    ? { ...e, inspectionRate: e.inspectionRate ? undefined : '100%' }
                    : e
                ),
              true
            );
            appendLog(`DIMINSPECT: Toggled Inspection Capsule frame (${!hit.inspectionRate ? '100%' : 'OFF'}).`, 'info');
            setActiveCommand(null);
          } else {
            appendLog('DIMINSPECT: Click a Dimension entity.', 'error');
          }
          break;
        }

        case 'GCCOINCIDENT':
        case 'GCPARALLEL':
        case 'GCPERPENDICULAR':
        case 'GCTANGENT':
        case 'GCCONCENTRIC':
        case 'GCSYMMETRIC':
        case 'GCEQUAL':
        case 'GCFIX':
        case 'GCHORIZONTAL':
        case 'GCVERTICAL': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog(`${c.id}: Click a drawing entity.`, 'error'); break; }
          const gcTypeMap: Record<string, Parameters<typeof addGeometricConstraintToDoc>[1]> = {
            GCCOINCIDENT: 'coincident',
            GCPARALLEL: 'parallel',
            GCPERPENDICULAR: 'perpendicular',
            GCTANGENT: 'tangent',
            GCCONCENTRIC: 'concentric',
            GCSYMMETRIC: 'symmetric',
            GCEQUAL: 'equal',
            GCFIX: 'fix',
            GCHORIZONTAL: 'horizontal',
            GCVERTICAL: 'vertical',
          };
          const gcType = gcTypeMap[c.id];
          const minCount = gcType === 'fix' || gcType === 'horizontal' || gcType === 'vertical' ? 1 : 2;
          const nextIds = [...c.targetEntityIds, hit.id];
          if (nextIds.length < minCount) {
            setActiveCommand({ ...c, targetEntityIds: nextIds });
            appendLog(`${c.id}: Selected 1st object. Click 2nd object.`, 'command');
          } else {
            const res = addGeometricConstraintToDoc(currentDoc, gcType, nextIds);
            if (res.ok) {
              updateDocument(() => res.doc, true);
              appendLog(`${c.id}: ${res.message}`, 'info');
            } else {
              appendLog(`${c.id}: ${res.message}`, 'error');
            }
            setActiveCommand(null);
          }
          break;
        }

        case 'DCLINEAR':
        case 'DCALIGNED':
        case 'DCRADIUS':
        case 'DCANGULAR': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog(`${c.id}: Click a Line, Circle, or Arc to constrain.`, 'error'); break; }
          const dcType = c.id.toLowerCase() as Parameters<typeof addDimensionalConstraintToDoc>[1];
          const res = addDimensionalConstraintToDoc(currentDoc, dcType, hit.id);
          if (res.ok) {
            updateDocument(() => res.doc, true);
            appendLog(`${c.id}: Created dimensional constraint ${res.paramName} = ${res.value}.`, 'info');
          } else {
            appendLog(`${c.id}: Could not attach constraint to selected object type.`, 'error');
          }
          setActiveCommand(null);
          break;
        }

        case 'DELCON': {
          const hit = hitTestEntities(pickWorld, visibleEntities, pickTol, currentDoc.blocks);
          if (!hit) { appendLog('DELCON: Click an entity to remove its parametric constraints.', 'error'); break; }
          updateDocument(
            (prev) => ({
              ...prev,
              geometricConstraints: (prev.geometricConstraints || []).filter((g) => !g.entityIds.includes(hit.id)),
              dimensionalConstraints: (prev.dimensionalConstraints || []).filter((d) => !d.entityIds.includes(hit.id)),
            }),
            true
          );
          appendLog(`DELCON: Cleared constraints linked to ${hit.type.toUpperCase()}.`, 'info');
          setActiveCommand(null);
          break;
        }
      }
    },
    [
      activeCommand,
      appendLog,
      baseEntityProps,
      captureAssocRef,
      doc.activeDimStyleId,
      doc.blocks,
      doc.settings,
      getEffectiveCamera,
      getSpaceEntities,
      isLayerLocked,
      lastLinearDim,
      openEditTextForEntity,
      openSystemModal,
      performCopyClipboard,
      performCutClipboard,
      performPasteAtPoint,
      selectedIds,
      updateDocument,
      updateSpaceEntities,
      visibleEntities,
    ]
  );

  const confirmSelectionStep = useCallback(() => {
    if (!activeCommand || !isSelectionPhase(activeCommand)) return false;
    const ids =
      activeCommand.selectedIdsAtStart.length > 0
        ? activeCommand.selectedIdsAtStart
        : Array.from(selectedIds);
    if (activeCommand.id === 'SELECT') {
      const summary = summarizeSelection(visibleEntities, new Set(ids));
      appendLog(`SELECT: Kept ${summary.summaryLabel}.`, 'command');
      setActiveCommand(null);
      return true;
    }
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
    if (activeCommand.id === 'MLEADER_ALIGN' || activeCommand.id === 'MLEADER_COLLECT') {
      const spaceEnts = getSpaceEntities(docRef.current);
      const leaderIds = ids.filter((id) => spaceEnts.some((e) => e.id === id && e.type === 'leader'));
      if (leaderIds.length < 2) {
        appendLog(`${activeCommand.id}: Select at least 2 Leaders or Multileaders.`, 'error');
        return false;
      }
      setActiveCommand({
        ...activeCommand,
        step: 1,
        selectedIdsAtStart: leaderIds,
        textParam: activeCommand.id === 'MLEADER_ALIGN' ? activeCommand.textParam || 'vertical' : activeCommand.textParam || 'newline',
      });
      return true;
    }
    setActiveCommand({ ...activeCommand, step: 1, selectedIdsAtStart: ids, subSelectMode: null, points: [] });
    return true;
  }, [activeCommand, appendLog, getSpaceEntities, openBlockPromptForSelection, runJoinForIds, selectedIds, visibleEntities]);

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
          updateSpaceEntities(
            (ents) => [
              ...ents,
              {
                ...baseProps,
                id: createId('line'),
                type: 'line',
                p1: c.points[c.points.length - 1],
                p2: c.points[0],
              },
            ],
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
        updateSpaceEntities(
          (ents) => [...ents, { ...baseProps, id: createId('pline'), type: 'polyline', points: c.points, closed: closeChain }],
          true
        );
        appendLog('PLINE: Polyline created.', 'info');
      } else if (c.id === 'MLINE' && c.points.length >= 2) {
        updateSpaceEntities(
          (ents) => [
            ...ents,
            {
              ...baseProps,
              id: createId('mline'),
              type: 'mline',
              points: c.points,
              offset: c.numericParam || 200,
              closed: closeChain,
            },
          ],
          true
        );
        appendLog('MLINE: Multiline created.', 'info');
      } else if (c.id === 'SPLINE' && c.points.length >= 2) {
        updateSpaceEntities(
          (ents) => [
            ...ents,
            {
              ...baseProps,
              id: createId('spl'),
              type: 'spline',
              controlPoints: c.points,
              closed: closeChain,
            },
          ],
          true
        );
        appendLog('SPLINE: Spline created.', 'info');
      } else if (c.id === 'BOUNDARY' && c.points.length >= 3) {
        updateSpaceEntities(
          (ents) => [...ents, { ...baseProps, id: createId('bnd'), type: 'polyline', points: c.points, closed: true }],
          true
        );
        appendLog('BOUNDARY: Closed boundary created.', 'info');
      } else if (c.id === '3DPOLY' && c.points.length >= 2) {
        const zStep = c.numericParam || 0;
        updateSpaceEntities(
          (ents) => [
            ...ents,
            {
              ...baseProps,
              id: createId('3dpoly'),
              type: 'polyline',
              points: c.points,
              closed: closeChain,
              is3d: true,
              elevations: c.points.map((_, idx) => idx * zStep),
            },
          ],
          true
        );
        appendLog('3DPOLY: 3D Polyline created.', 'info');
      } else if (c.id === 'SOLID' && c.points.length >= 3) {
        const solidPoly = build2DSolidEntity(c.points, baseProps);
        updateSpaceEntities((ents) => [...ents, solidPoly], true);
        appendLog('SOLID: Created filled 2D solid polygon.', 'info');
      } else if (c.id === 'WIPEOUT' && c.points.length >= 3) {
        updateSpaceEntities(
          (ents) => [
            ...ents,
            { ...baseProps, id: createId('wipeout'), type: 'polyline', points: c.points, closed: true, wipeout: true },
          ],
          true
        );
        appendLog('WIPEOUT: Mask boundary created.', 'info');
      } else if ((c.id === 'LEADER' || c.id === 'MLEADER') && c.points.length >= 2) {
        const draft = leaderDraftOptsRef.current;
        const normalizedPts = buildLeaderPointsFromPicks(c.points, draft);
        const isMulti = c.id === 'MLEADER';
        if (draft.contentType === 'none' || c.pendingLeaderText !== undefined) {
          const created: LeaderEntity = {
            ...baseProps,
            id: createId('lead'),
            type: 'leader',
            points: normalizedPts,
            text: draft.contentType === 'none' ? '' : c.pendingLeaderText || '',
            textHeight: draft.textHeight,
            isMulti,
            ...applyOptionsToLeaderFields(draft),
          };
          updateSpaceEntities((ents) => [...ents, created], true);
          appendLog(`${c.id}: Placed ${isMulti ? 'multileader' : 'leader'}.`, 'info');
        } else {
          const side = resolveLeaderLandingSide({ points: normalizedPts, textSide: draft.textSide });
          setLeaderEditorState({
            mode: 'create',
            isMulti,
            points: normalizedPts,
            initialText: draft.contentType === 'block' ? 'A1' : draft.defaultText,
            initialOptions: draft,
            initialSide: side,
          });
        }
      } else if (c.id === 'MLEADER_COLLECT' && c.step >= 1) {
        const selSet = new Set(c.selectedIdsAtStart);
        const sep: LeaderCollectSeparator =
          c.textParam === 'comma' ? 'comma' : c.textParam === 'space' ? 'space' : 'newline';
        let mergedId: string | null = null;
        let count = 0;
        updateSpaceEntities((ents, prev) => {
          const targets = ents.filter((e): e is LeaderEntity => e.type === 'leader' && selSet.has(e.id));
          const res = collectLeaderEntities(targets, undefined, sep, prev);
          if (!res) return ents;
          count = targets.length;
          mergedId = res.merged.id;
          const removeSet = new Set(res.removedIds);
          return ents.filter((e) => !removeSet.has(e.id)).map((e) => (e.id === res.merged.id ? res.merged : e));
        }, true);
        if (mergedId) {
          setSelectedIds(new Set([mergedId]));
          appendLog(`MLEADER_COLLECT: Collected ${count} leaders into one multileader.`, 'info');
        }
      } else if (c.id === 'ALIGN' && c.step >= 1 && c.points.length === 2) {
        const shift = sub(c.points[1], c.points[0]);
        const selSet = new Set(c.selectedIdsAtStart);
        updateSpaceEntities(
          (ents) =>
            ents.map((e) =>
              selSet.has(e.id) && !isLayerLocked(e.layerId) ? translateEntity(e, shift) : e
            ),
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
      } else if (c.id === 'FENCE') {
        if (c.points.length >= 2) {
          const matched = visibleEntities.filter((ent) => entityIntersectsFence(ent, c.points, docRef.current.blocks));
          const next = new Set(multiSelectMode ? selectedIdsRef.current : []);
          for (const ent of matched) next.add(ent.id);
          selectedIdsRef.current = next;
          setSelectedIds(next);
          appendLog(`FENCE: Selected ${matched.length} crossed object(s) (${next.size} total).`, 'command');
        } else {
          appendLog('FENCE: Need at least 2 points.', 'info');
        }
      } else if (c.id === 'WPOLYGON' || c.id === 'CPOLYGON') {
        if (c.points.length >= 3) {
          const isCrossing = c.id === 'CPOLYGON';
          const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
          const matched = selectEntitiesInPolygon(selectable, c.points, isCrossing, docRef.current.blocks);
          const next = new Set(multiSelectMode ? selectedIdsRef.current : []);
          for (const ent of matched) next.add(ent.id);
          selectedIdsRef.current = next;
          setSelectedIds(next);
          appendLog(
            `${c.id}: Selected ${matched.length} ${isCrossing ? 'enclosed/crossed' : 'enclosed'} object(s) (${next.size} total).`,
            'command'
          );
        } else {
          appendLog(`${c.id}: Need at least 3 vertices.`, 'info');
        }
      } else if (c.id === 'MARKUP_CALLOUT' && c.points.length >= 2) {
        const pts = [...c.points];
        setTextModalPrompt({
          title: 'Markup Callout Note',
          defaultVal: 'CHECK DIMENSION / REVISE',
          onConfirm: (txt) => {
            updateSpaceEntities(
              (ents, prev) => {
                const styleHeight =
                  prev.dimStyles.find((d) => d.id === prev.activeDimStyleId)?.textHeight || 180;
                return [
                  ...ents,
                  {
                    ...baseProps,
                    id: createId('mkcall'),
                    type: 'leader',
                    points: pts,
                    text: txt,
                    textHeight: styleHeight,
                    isMulti: true,
                    boxed: true,
                    color: '#f43f5e',
                    isMarkup: true,
                    markupStatus: 'open',
                    markupAuthor: prev.metadata.author || 'Reviewer',
                    markupNote: txt,
                  },
                ];
              },
              true
            );
            appendLog('MARKUP_CALLOUT: Added redline markup callout.', 'info');
          },
        });
      } else if (c.id === 'MARKUP_FREEHAND' && c.points.length >= 2) {
        updateSpaceEntities(
          (ents, prev) => [
            ...ents,
            {
              ...baseProps,
              id: createId('mkfh'),
              type: 'polyline',
              points: c.points,
              closed: false,
              color: '#f43f5e',
              lineweight: 0.5,
              isMarkup: true,
              markupStatus: 'open',
              markupAuthor: prev.metadata.author || 'Reviewer',
            },
          ],
          true
        );
        appendLog('MARKUP_FREEHAND: Added redline markup sketch.', 'info');
      } else {
        appendLog(`${c.id}: Finished.`, 'info');
      }
      setActiveCommand(null);
    },
    [activeCommand, appendLog, baseEntityProps, confirmSelectionStep, doc.settings, isLayerLocked, multiSelectMode, updateSpaceEntities, visibleEntities]
  );

  const executeDispatchedCommand = useCallback(
    (commandId: string, args: string[]) => {
      if (commandId === 'TOOLSPACE_TOGGLE') {
        setCivilToolspaceOpen((v) => !v);
        appendLog('TOOLSPACE: Toggled Toolspace (Prospector / Settings).', 'info');
        return true;
      }
      if (commandId === 'PALETTE_TOGGLE') {
        toggleSeparatePanel('panel_properties');
        appendLog('PROPERTIES: Toggled Properties Palette.', 'info');
        return true;
      }
      if (commandId === 'PLAN_PROFILE_SPLIT_TOGGLE') {
        setPlanProfileSplitOpen((v) => !v);
        appendLog('PLANPROFILESPLIT: Toggled Plan-Profile Split Viewport.', 'info');
        return true;
      }
      if (commandId === 'PANORAMA_TOGGLE') {
        setCivilStudioTab((prev) => (prev === 'panorama' ? null : 'panorama'));
        appendLog('PANORAMA: Toggled Panorama / Command Event Viewer.', 'info');
        return true;
      }
      if (commandId === 'PROF_VIEW_CREATE') {
        setPlanProfileSplitOpen(true);
        appendLog('PVIEW: Opened Plan-Profile Split Viewport with data bands.', 'info');
        return true;
      }
      if (commandId === 'ALIGN_FROM_LAYOUT') {
        startCommand('CIVILALIGNMENT');
        return true;
      }
      if (commandId === 'ALIGN_FROM_POLYLINE') {
        const selectedPoly = docRef.current.entities.find(
          (ent) => selectedIdsRef.current.has(ent.id) && ent.type === 'polyline'
        );
        if (selectedPoly) {
          updateDocument((prev) => {
            const res = createAlignmentFromPolylineEntity(prev, selectedPoly.id);
            if (res.alignment) {
              appendLog(
                `ALNPL: Created alignment "${res.alignment.name}" from selected polyline (${res.alignment.pis.length} PIs).`,
                'info'
              );
            }
            return res.doc;
          }, true);
        } else {
          appendLog('ALNPL: Select a polyline first, or opening Alignment Builder.', 'info');
          startCommand('CIVILALIGNMENT');
        }
        return true;
      }
      if (commandId === 'PROF_SURFACE_CREATE') {
        startCommand('CIVILPROFILE');
        return true;
      }
      if (commandId === 'CANT_DESIGN_CALC') {
        setCivilStudioTab('profiles');
        appendLog('CANT / SUPERELEV: Opened Profiles & Cant/Superelevation studio.', 'info');
        return true;
      }
      if (commandId === 'CORRIDOR_CREATE') {
        startCommand('CORRIDOR_3D');
        return true;
      }
      if (commandId === 'SAMPLE_LINES_CREATE') {
        setCivilStudioTab('profiles');
        appendLog('SL: Opened Sample Lines & Cross-Section generator.', 'info');
        return true;
      }
      if (commandId === 'VOLUME_DASHBOARD') {
        setCivilStudioTab('surfaces');
        appendLog('QVOL: Opened Surface Cut/Fill Volume Dashboard.', 'info');
        return true;
      }
      if (commandId === 'RAIL_GAUGE_SET') {
        const rawGauge = args[0];
        const presetId: 'broad' | 'standard' | 'meter' | null =
          rawGauge === '1676' || rawGauge?.toLowerCase() === 'broad'
            ? 'broad'
            : rawGauge === '1435' || rawGauge?.toLowerCase() === 'standard'
              ? 'standard'
              : rawGauge === '1000' || rawGauge?.toLowerCase() === 'meter'
                ? 'meter'
                : null;
        if (presetId) {
          updateDocument((prev) => applyRailGaugePreset(prev, presetId), true);
          appendLog(`RAILGAUGE: Applied ${presetId} gauge preset (${rawGauge}).`, 'info');
        } else {
          setCivilStudioTab('profiles');
          appendLog('RAILGAUGE: Select Broad (1676), Standard (1435), or Meter (1000) mm.', 'info');
        }
        return true;
      }
      return false;
    },
    [appendLog, setPanelDockConfig, startCommand, updateDocument]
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
        const upperTrim = trimmed.toUpperCase();
        // AutoCAD-style panel & shortcut command aliases in Command Line
        const panelAliasMap: Record<string, StudioDockItemId> = {
          PANEL_LAYERS: 'panel_layers',
          LAYERS: 'panel_layers',
          PANEL_PROPERTIES: 'panel_properties',
          PROP: 'panel_properties',
          PR: 'panel_properties',
          PANEL_BLOCKS: 'panel_blocks',
          BLOCKS: 'panel_blocks',
          DC: 'panel_blocks',
          ADCENTER: 'panel_blocks',
          PANEL_ACTIONS: 'panel_actions',
          ACTIONS: 'panel_actions',
          TP: 'panel_actions',
          TOOLPALETTES: 'panel_actions',
          PANEL_DRAWINGS: 'panel_drawings',
          DRAWINGS: 'panel_drawings',
          SSM: 'panel_drawings',
          SHEETSET: 'panel_drawings',
          PANEL_PLATFORM: 'panel_platform',
          PLATFORM: 'panel_platform',
          DOCS: 'panel_platform',
          PANEL_COMMAND: 'panel_command',
          CONSOLE: 'panel_command',
        };
        if (upperTrim in panelAliasMap) {
          const targetPanel = panelAliasMap[upperTrim];
          if (autoHideTimerRef.current !== null) {
            window.clearTimeout(autoHideTimerRef.current);
            autoHideTimerRef.current = null;
          }
          setActiveAutoHide(null);
          const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
          const cur = studioDockLayoutRef.current.items[targetPanel];
          const isExpanded = Boolean(cur && cur.visible && cur.dock === linkedSide && !cur.autoHide);
          if (isExpanded) {
            setSelectedRightPanelId(null);
            setRightAutoHideMode(false);
            setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, targetPanel));
          } else {
            setSelectedRightPanelId(targetPanel);
            setRightAutoHideMode(false);
            setStudioDockLayout((prev) => activateSingleSidePanel(prev, targetPanel, linkedSide));
          }
          appendLog(`Toggled ${targetPanel.replace('panel_', '').toUpperCase()} panel.`, 'info');
          return;
        }
        if (upperTrim === 'TOGGLE_AUTOHIDE' || upperTrim === 'AUTOHIDE') {
          if (autoHideTimerRef.current !== null) {
            window.clearTimeout(autoHideTimerRef.current);
            autoHideTimerRef.current = null;
          }
          setActiveAutoHide(null);
          const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
          const anyPinnedRight = RIGHT_STRIP_PANEL_ORDER.some((pid) => {
            const st = studioDockLayoutRef.current.items[pid];
            return st && st.visible && st.dock === linkedSide && !st.autoHide;
          });
          if (anyPinnedRight) {
            const activeId =
              RIGHT_STRIP_PANEL_ORDER.find((pid) => {
                const st = studioDockLayoutRef.current.items[pid];
                return st && st.visible && st.dock === linkedSide && !st.autoHide;
              }) ?? selectedRightPanelIdRef.current ?? 'panel_layers';
            setSelectedRightPanelId(activeId);
            setRightAutoHideMode(true);
            setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, activeId));
          } else {
            const target = selectedRightPanelIdRef.current ?? 'panel_layers';
            setSelectedRightPanelId(target);
            setRightAutoHideMode(false);
            setStudioDockLayout((prev) => activateSingleSidePanel(prev, target, linkedSide));
          }
          appendLog('Toggled panel Auto-Hide mode.', 'info');
          return;
        }
        if (upperTrim === 'SHORTCUTS' || upperTrim === 'KEYSHORTCUTS') {
          setStudioShortcutsOpen(true);
          return;
        }
        if (upperTrim === 'COMMANDLINE') {
          setShowCommandLine((v) => !v);
          return;
        }
        // Handle pending workspace switch auto-prompt (e.g., CANT typed in Drafting)
        if (pendingWorkspaceSwitchCmdRef.current) {
          const pendingRaw = pendingWorkspaceSwitchCmdRef.current;
          if (upperTrim === 'Y' || upperTrim === 'YES') {
            pendingWorkspaceSwitchCmdRef.current = null;
            applyWorkspaceProfileById('world3d');
            const retryResolved = resolveDispatcherAlias(pendingRaw);
            if (retryResolved) {
              executeDispatchedCommand(retryResolved.commandId, retryResolved.args);
            }
            return;
          }
          if (upperTrim === 'N' || upperTrim === 'NO' || upperTrim === 'ESC') {
            pendingWorkspaceSwitchCmdRef.current = null;
            appendLog('Workspace switch cancelled.', 'info');
            return;
          }
          pendingWorkspaceSwitchCmdRef.current = null;
        }

        // Check Unified Command Dispatcher v1.0 first (aliases, workspace guard, Civil 3D rail/highway)
        const inCivilWorkspace =
          workspacePresetRef.current === 'world3d' ||
          workspaceSystemRef.current.activeWorkspaceId === 'world3d';
        const dispatched = dispatchCommandRequest(trimmed, {
          activeWorkspace: inCivilWorkspace ? 'civil3d_rail_highway' : 'drafting',
          selectedCount: selectedIdsRef.current.size,
        });
        if (dispatched.status === 'needs_workspace_switch') {
          pendingWorkspaceSwitchCmdRef.current = trimmed;
          appendLog(dispatched.prompt, 'prompt');
          return;
        }
        if (dispatched.status === 'ready') {
          const handled = executeDispatchedCommand(dispatched.commandId, dispatched.args);
          if (handled) {
            return;
          }
        }

        const resolved = resolveCommandInput(trimmed);
        if (resolved) {
          startCommand(resolved.id);
        } else {
          const customTarget = docRef.current.customCommandAliases?.[upperTrim];
          const customResolved = customTarget ? resolveCommandInput(customTarget) : null;
          if (customResolved) {
            startCommand(customResolved.id);
          } else {
            appendLog(`Unknown command "${trimmed}".`, 'error');
          }
        }
        return;
      }

      const up = trimmed.toUpperCase();
      const c = activeCommand;
      if (isSelectionPhase(activeCommand)) {
        const pushSelUndo = (cmd: ActiveCommandSession, snapSet: ReadonlySet<string>): string[][] => [
          ...(cmd.selectionUndoStack || []).slice(-19),
          Array.from(snapSet),
        ];

        if (up === 'R' || up === 'REMOVE') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            selectRemoveMode: true,
            textParam: 'remove',
            subSelectMode: null,
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Switched to Remove Objects mode.`, 'info');
          return;
        }
        if (up === 'A' || up === 'ADD') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            selectRemoveMode: false,
            textParam: 'add',
            subSelectMode: null,
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Switched to Add Objects mode.`, 'info');
          return;
        }
        if (up === 'W' || up === 'WINDOW') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            subSelectMode: 'window',
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Window mode — click first corner then opposite corner.`, 'info');
          return;
        }
        if (up === 'C' || up === 'CROSSING') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            subSelectMode: 'crossing',
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Crossing mode — click first corner then opposite corner.`, 'info');
          return;
        }
        if (up === 'F' || up === 'FENCE') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            subSelectMode: 'fence',
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Fence sub-selection — click fence points, then press Enter.`, 'info');
          return;
        }
        if (up === 'WP' || up === 'WPOLYGON') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            subSelectMode: 'wpolygon',
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Window Polygon — click 3+ vertices, then press Enter.`, 'info');
          return;
        }
        if (up === 'CP' || up === 'CPOLYGON' || up === 'CPOLY') {
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            subSelectMode: 'cpolygon',
            points: [],
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(`${activeCommand.id}: Crossing Polygon — click 3+ vertices, then press Enter.`, 'info');
          return;
        }
        if (up === 'U' || up === 'UNDO') {
          if (activeCommand.subSelectMode && activeCommand.points.length > 0) {
            const updatedCmd: ActiveCommandSession = {
              ...activeCommand,
              points: activeCommand.points.slice(0, -1),
            };
            activeCommandRef.current = updatedCmd;
            setActiveCommand(updatedCmd);
            return;
          }
          if (activeCommand.subSelectMode) {
            const updatedCmd: ActiveCommandSession = {
              ...activeCommand,
              subSelectMode: null,
              points: [],
            };
            activeCommandRef.current = updatedCmd;
            setActiveCommand(updatedCmd);
            appendLog(`${activeCommand.id}: Cancelled ${activeCommand.subSelectMode.toUpperCase()} sub-mode.`, 'info');
            return;
          }
          const stack = activeCommand.selectionUndoStack || [];
          if (stack.length > 0) {
            const prevSnapshot = stack[stack.length - 1];
            const restoredSet = new Set(prevSnapshot);
            selectedIdsRef.current = restoredSet;
            setSelectedIds(restoredSet);
            const updatedCmd: ActiveCommandSession = {
              ...activeCommand,
              selectedIdsAtStart: prevSnapshot,
              selectionUndoStack: stack.slice(0, -1),
            };
            activeCommandRef.current = updatedCmd;
            setActiveCommand(updatedCmd);
            appendLog(`${activeCommand.id}: Undid last selection (${restoredSet.size} selected).`, 'info');
          } else {
            appendLog(`${activeCommand.id}: Nothing left to undo in selection.`, 'info');
          }
          return;
        }
        if (up === 'ALL') {
          const prevSnap = selectedIdsRef.current;
          const next = activeCommand.selectRemoveMode
            ? new Set<string>()
            : new Set(visibleEntities.map((e) => e.id));
          selectedIdsRef.current = next;
          setSelectedIds(next);
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            selectedIdsAtStart: Array.from(next),
            selectionUndoStack: pushSelUndo(activeCommand, prevSnap),
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(
            activeCommand.selectRemoveMode
              ? `${activeCommand.id}: Removed all objects from selection.`
              : `${activeCommand.id}: Added all ${next.size} visible object(s) to selection.`,
            'info'
          );
          return;
        }
        if (up === 'P' || up === 'PREV' || up === 'PREVIOUS') {
          const validIds = new Set(visibleEntities.map((e) => e.id));
          const prevRestored = Array.from(previousSelectionIdsRef.current).filter((id) => validIds.has(id));
          if (prevRestored.length === 0) {
            appendLog(`${activeCommand.id}: No previous selection set available.`, 'info');
            return;
          }
          const prevSnap = selectedIdsRef.current;
          const next = new Set(prevSnap);
          if (activeCommand.selectRemoveMode) {
            for (const id of prevRestored) next.delete(id);
          } else {
            for (const id of prevRestored) next.add(id);
          }
          selectedIdsRef.current = next;
          setSelectedIds(next);
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            selectedIdsAtStart: Array.from(next),
            selectionUndoStack: pushSelUndo(activeCommand, prevSnap),
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(
            `${activeCommand.id}: ${activeCommand.selectRemoveMode ? 'Removed' : 'Added'} ${prevRestored.length} previous object(s) (${next.size} total).`,
            'info'
          );
          return;
        }
        if (up === 'L' || up === 'LAST') {
          const lastEnt = [...visibleEntities].reverse().find((e) => !(e.type === 'point' && e.isDefpoint));
          if (!lastEnt) {
            appendLog(`${activeCommand.id}: No objects exist in active space.`, 'info');
            return;
          }
          const prevSnap = selectedIdsRef.current;
          const next = new Set(prevSnap);
          if (activeCommand.selectRemoveMode) {
            next.delete(lastEnt.id);
          } else {
            next.add(lastEnt.id);
          }
          selectedIdsRef.current = next;
          setSelectedIds(next);
          const updatedCmd: ActiveCommandSession = {
            ...activeCommand,
            selectedIdsAtStart: Array.from(next),
            selectionUndoStack: pushSelUndo(activeCommand, prevSnap),
          };
          activeCommandRef.current = updatedCmd;
          setActiveCommand(updatedCmd);
          appendLog(
            `${activeCommand.id}: ${activeCommand.selectRemoveMode ? 'Removed' : 'Added'} last object (${lastEnt.type.toUpperCase()}) (${next.size} total).`,
            'info'
          );
          return;
        }
        if (up === 'DONE' || trimmed === '') {
          if (
            activeCommand.subSelectMode === 'fence' ||
            activeCommand.subSelectMode === 'wpolygon' ||
            activeCommand.subSelectMode === 'cpolygon'
          ) {
            const subMode = activeCommand.subSelectMode;
            const minPts = subMode === 'fence' ? 2 : 3;
            if (activeCommand.points.length >= minPts) {
              const currentDoc = docRef.current;
              const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
              const matched =
                subMode === 'fence'
                  ? selectable.filter((ent) => entityIntersectsFence(ent, activeCommand.points, currentDoc.blocks))
                  : selectEntitiesInPolygon(
                      selectable,
                      activeCommand.points,
                      subMode === 'cpolygon',
                      currentDoc.blocks
                    );
              const expanded = expandSelectionIdsWithGroups(
                matched.map((e) => e.id),
                currentDoc.groups,
                currentDoc.settings.pickStyleGroup !== false
              );
              const prevSnap = selectedIdsRef.current;
              const next = new Set(prevSnap);
              if (activeCommand.selectRemoveMode) {
                expanded.forEach((id) => next.delete(id));
              } else {
                expanded.forEach((id) => next.add(id));
              }
              selectedIdsRef.current = next;
              setSelectedIds(next);
              const updatedCmd: ActiveCommandSession = {
                ...activeCommand,
                subSelectMode: null,
                points: [],
                selectedIdsAtStart: Array.from(next),
                selectionUndoStack: pushSelUndo(activeCommand, prevSnap),
              };
              activeCommandRef.current = updatedCmd;
              setActiveCommand(updatedCmd);
              appendLog(
                `${subMode.toUpperCase()}: ${activeCommand.selectRemoveMode ? 'Removed' : 'Added'} ${expanded.size} object(s) (${next.size} total).`,
                'info'
              );
              return;
            }
            if (activeCommand.points.length > 0) {
              appendLog(
                `${subMode.toUpperCase()}: Pick at least ${minPts} points before pressing Enter (or press U to cancel).`,
                'error'
              );
              return;
            }
          }
          confirmSelectionStep();
          return;
        }
      }

      if (trimmed === '') {
        finishMultiPointCommand(false);
        return;
      }
      if (c && c.id === 'POLYGON' && (up === 'I' || up === 'C')) {
        const mode = up === 'C' ? 'C' : 'I';
        setActiveCommand({ ...c, textParam: mode });
        appendLog(`POLYGON mode: ${mode === 'C' ? 'Circumscribed about circle' : 'Inscribed in circle'}.`, 'info');
        return;
      }
      if ((c.id === 'ROTATE' || c.id === 'SCALE') && c.step >= 1 && (up === 'C' || up === 'COPY')) {
        const nextCopy = !c.copyMode;
        setActiveCommand({ ...c, copyMode: nextCopy });
        appendLog(`${c.id}: Copy mode ${nextCopy ? 'ON (keeps originals)' : 'OFF'}.`, 'info');
        return;
      }
      if (c.id === 'MIRROR' && c.step >= 1 && (up === 'Y' || up === 'YES' || up === 'N' || up === 'NO')) {
        const erase = up === 'Y' || up === 'YES';
        setActiveCommand({ ...c, eraseSource: erase });
        appendLog(`MIRROR: ${erase ? 'Will erase source objects.' : 'Will keep source objects.'}`, 'info');
        return;
      }
      if ((c.id === 'FILLET' || c.id === 'CHAMFER') && (up === 'M' || up === 'MULTIPLE')) {
        const nextMult = !c.multiple;
        setActiveCommand({ ...c, multiple: nextMult });
        appendLog(`${c.id}: Multiple mode ${nextMult ? 'ON' : 'OFF'}.`, 'info');
        return;
      }
      if ((c.id === 'HATCH' || c.id === 'BHATCH' || c.id === 'GRADIENT') && (up === 'SETTINGS' || up === 'T')) {
        setActiveCommand(null);
        openSystemModal(c.id === 'GRADIENT' ? 'gradient' : 'bhatch');
        return;
      }
      if (c.id === 'OFFSET' && (up === 'T' || up === 'THROUGH')) {
        const nextT = !c.throughMode;
        setActiveCommand({ ...c, throughMode: nextT });
        appendLog(`OFFSET: Through-point mode ${nextT ? 'ON' : 'OFF'}.`, 'info');
        return;
      }
      if (c.id === 'BREAK' && (up === '1P' || up === '2P')) {
        const twoPt = up === '2P';
        setActiveCommand({ ...c, breakTwoPoint: twoPt, targetEntityIds: [], pickPoints: [] });
        appendLog(`BREAK: Switched to ${twoPt ? '2-Point Gap' : '1-Point Split'} mode.`, 'info');
        return;
      }
      if (c.id === 'LENGTHEN' && (up === 'DE' || up === 'DELTA' || up === 'T' || up === 'TOTAL' || up === 'PE' || up === 'PERCENT')) {
        const nextMode = up === 'T' || up === 'TOTAL' ? 'total' : up === 'PE' || up === 'PERCENT' ? 'percent' : 'delta';
        const nextParam =
          nextMode === 'percent' && c.numericParam <= 0
            ? 150
            : nextMode === 'total' && c.numericParam <= 0
              ? 1000
              : c.numericParam;
        setActiveCommand({ ...c, lengthenMode: nextMode, numericParam: nextParam });
        appendLog(`LENGTHEN: Mode switched to ${nextMode.toUpperCase()}.`, 'info');
        return;
      }
      if ((c.id === 'DIMLINEAR' || c.id === 'DIMALIGNED') && c.points.length === 0 && (up === 'O' || up === 'OBJECT')) {
        const nextSelObj = !c.dimSelectObj;
        setActiveCommand({ ...c, dimSelectObj: nextSelObj });
        appendLog(`${c.id}: ${nextSelObj ? 'Click object edge to dimension.' : 'Switched to 2-point pick.'}`, 'info');
        return;
      }
      if (c.id === 'RECTANG' && (up === 'D' || up === 'DIMENSIONS')) {
        const nextDimMode = !c.rectDimMode;
        setActiveCommand({ ...c, rectDimMode: nextDimMode });
        appendLog(`RECTANG: ${nextDimMode ? 'Enter WxH or W,H dimensions.' : 'Switched to corner pick.'}`, 'info');
        return;
      }
      if (c.id === 'LEADER' || c.id === 'MLEADER') {
        const draft = leaderDraftOptsRef.current;
        const applyDraft = (patch: Partial<LeaderDraftOptions>, msg: string, nextOrder?: LeaderPlacementOrder) => {
          updateLeaderDraftOpts({ ...draft, ...patch });
          if (nextOrder) {
            setActiveCommand({ ...c, textParam: nextOrder, points: [], pendingLeaderText: undefined });
          }
          scheduleCanvasRender();
          appendLog(`${c.id}: ${msg}`, 'info');
        };
        if (up === 'S' || up === 'SPLINE') {
          const nextType: LeaderLineType = draft.leaderType === 'spline' ? 'straight' : 'spline';
          applyDraft({ leaderType: nextType }, `Leader line switched to ${nextType.toUpperCase()}.`);
          return;
        }
        if (up === 'D' || up === 'DOGLEG') {
          const nextDog = !draft.hasDogleg;
          applyDraft(
            { hasDogleg: nextDog, doglegLength: nextDog ? Math.max(draft.doglegLength, draft.textHeight * 1.25) : 0 },
            `Dogleg landing ${nextDog ? 'ON' : 'OFF'}.`
          );
          return;
        }
        if (up === 'F' || up === 'FRAME') {
          const order: LeaderFrameStyle[] = ['none', 'rect', 'rounded', 'capsule'];
          const nextFrame = order[(order.indexOf(draft.frameStyle) + 1) % order.length];
          applyDraft({ frameStyle: nextFrame }, `Text frame set to ${nextFrame.toUpperCase()}.`);
          return;
        }
        if (up === 'M' || up === 'MASK') {
          applyDraft({ backgroundMask: !draft.backgroundMask }, `Background mask ${!draft.backgroundMask ? 'ON' : 'OFF'}.`);
          return;
        }
        if (up === 'H' || up === 'HEAD') {
          applyDraft({ placementOrder: 'head_first' }, 'Placement order: Arrowhead first.', 'head_first');
          return;
        }
        if (up === 'L' || up === 'LANDING') {
          applyDraft({ placementOrder: 'landing_first' }, 'Placement order: Landing first.', 'landing_first');
          return;
        }
        if (up === 'C' || up === 'CONTENT') {
          applyDraft({ placementOrder: 'content_first' }, 'Placement order: Content first.', 'content_first');
          return;
        }
        if (up === '2') {
          applyDraft({ maxPoints: 2 }, '2-point quick placement mode.');
          return;
        }
        if (up === '3') {
          applyDraft({ maxPoints: 3 }, '3-point bend placement mode.');
          return;
        }
        if (up === 'P' || up === 'POLY' || up === 'MULTI') {
          applyDraft({ maxPoints: 0 }, 'Multi-point leader mode (Enter to finish).');
          return;
        }
        if (up === 'N' || up === 'NONE') {
          applyDraft({ contentType: 'none' }, 'Content type set to NONE (arrow only).');
          return;
        }
        if (up === 'T' || up === 'TEXT' || up === 'MTEXT') {
          applyDraft({ contentType: 'mtext' }, 'Content type set to MTEXT.');
          return;
        }
        if (up === 'B' || up === 'BLOCK' || up === 'TAG') {
          applyDraft({ contentType: 'block' }, 'Content type set to TAG BUBBLE / BLOCK.');
          return;
        }
        if (up === 'A' || up === 'ANNOTATIVE') {
          applyDraft({ annotative: !draft.annotative }, `Annotative scaling ${!draft.annotative ? 'ON' : 'OFF'}.`);
          return;
        }
        if (up === 'O' || up === 'OPTIONS' || up === 'ST' || up === 'STYLE') {
          openSystemModal('mleaderstyle');
          return;
        }
      }
      if (c.id === 'MLEADER_ALIGN' && c.step >= 1) {
        if (up === 'V' || up === 'VERTICAL') {
          setActiveCommand({ ...c, textParam: 'vertical' });
          appendLog('MLEADER_ALIGN: Vertical alignment axis (shared X).', 'info');
          return;
        }
        if (up === 'H' || up === 'HORIZONTAL') {
          setActiveCommand({ ...c, textParam: 'horizontal' });
          appendLog('MLEADER_ALIGN: Horizontal alignment axis (shared Y).', 'info');
          return;
        }
        const sp = Number(trimmed);
        if (Number.isFinite(sp) && sp >= 0 && !trimmed.includes(',')) {
          setActiveCommand({ ...c, numericParam: sp });
          appendLog(`MLEADER_ALIGN: Spacing set to ${sp === 0 ? 'Keep existing' : sp}.`, 'info');
          return;
        }
      }
      if (c.id === 'MLEADER_COLLECT' && c.step >= 1) {
        if (up === 'N' || up === 'NEWLINE') {
          setActiveCommand({ ...c, textParam: 'newline' });
          appendLog('MLEADER_COLLECT: Separator set to New Line.', 'info');
          return;
        }
        if (up === 'C' || up === 'COMMA') {
          setActiveCommand({ ...c, textParam: 'comma' });
          appendLog('MLEADER_COLLECT: Separator set to Comma.', 'info');
          return;
        }
        if (up === 'S' || up === 'SPACE') {
          setActiveCommand({ ...c, textParam: 'space' });
          appendLog('MLEADER_COLLECT: Separator set to Space.', 'info');
          return;
        }
      }
      if (c.id === 'DRAWORDER') {
        const modeMap: Record<string, DrawOrderMode> = {
          F: 'front',
          FRONT: 'front',
          B: 'back',
          BACK: 'back',
          A: 'above',
          ABOVE: 'above',
          U: 'below',
          UNDER: 'below',
          BELOW: 'below',
          T: 'text_front',
          TEXT: 'text_front',
          H: 'hatch_back',
          HATCH: 'hatch_back',
        };
        const chosen = modeMap[up];
        if (chosen) {
          updateSpaceEntities((ents) => applyDrawOrder(ents, selectedIdsRef.current, chosen), true);
          scheduleCanvasRender();
          appendLog(`DRAWORDER: Applied "${chosen.replace('_', ' ')}".`, 'info');
          setActiveCommand(null);
          return;
        }
      }
      if (c.id === 'UCS') {
        if (up === 'W' || up === 'WORLD') {
          updateDocument(
            (prev) => ({
              ...prev,
              activeUcsName: 'WCS',
              settings: { ...prev.settings, ucsOrigin: { x: 0, y: 0 }, ucsAngle: 0 },
            }),
            true
          );
          scheduleCanvasRender();
          appendLog('UCS: Restored World Coordinate System (WCS).', 'info');
          setActiveCommand(null);
          return;
        }
        if (up === 'Z') {
          updateDocument(
            (prev) => ({
              ...prev,
              activeUcsName: 'Custom_Z',
              settings: {
                ...prev.settings,
                ucsAngle: ((prev.settings.ucsAngle || 0) + 90) % 360,
              },
            }),
            true
          );
          scheduleCanvasRender();
          appendLog('UCS: Rotated Z axis by +90°.', 'info');
          setActiveCommand(null);
          return;
        }
      }
      if (
        (up === 'C' || up === 'CLOSE') &&
        ['LINE', 'PLINE', '3DPOLY', 'SOLID', 'MLINE', 'SPLINE', 'BOUNDARY', 'WIPEOUT'].includes(c.id)
      ) {
        finishMultiPointCommand(true);
        return;
      }
      if (c.id === 'DONUT') {
        const donutPair = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
        if (donutPair) {
          const idVal = Math.max(0, parseFloat(donutPair[1]));
          const odVal = Math.max(idVal + 1, parseFloat(donutPair[2]));
          setActiveCommand({ ...c, numericParam: idVal, numericParam2: odVal });
          appendLog(`DONUT: Set Inside Dia = ${idVal}, Outside Dia = ${odVal}. Click center.`, 'info');
          return;
        }
      }
      if (up === 'U' || up === 'UNDO') {
        if (activeCommand.points.length > 0) {
          setActiveCommand({ ...activeCommand, points: activeCommand.points.slice(0, -1) });
        }
        return;
      }

      if (c && c.id === 'CIRCLE' && (up === 'R' || up === 'D' || up === '2P' || up === '3P')) {
        const nextMode = up === 'D' && c.textParam === 'D' ? 'R' : up;
        setActiveCommand({ ...c, textParam: nextMode, points: [] });
        appendLog(
          `CIRCLE mode switched to ${
            nextMode === 'D'
              ? 'Diameter'
              : nextMode === '2P'
                ? '2-Point'
                : nextMode === '3P'
                  ? '3-Point'
                  : 'Radius'
          }.`,
          'info'
        );
        return;
      }
      if (c && c.id === 'ARC' && (up === '3P' || up === 'CE')) {
        const nextMode = up === '3P' ? '3P' : 'CSE';
        setActiveCommand({ ...c, textParam: nextMode, points: [] });
        appendLog(`ARC mode switched to ${nextMode === '3P' ? '3-Point' : 'Center-Start-End'}.`, 'info');
        return;
      }

      // RECTANG WxH input (e.g. "500x300") or W,H when rectDimMode is active
      if (c.id === 'RECTANG' && c.points.length === 1) {
        const whMatch =
          trimmed.match(/^(-?\d+(?:\.\d+)?)\s*[x×]\s*(-?\d+(?:\.\d+)?)$/i) ||
          (c.rectDimMode ? trimmed.match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/) : null);
        if (whMatch) {
          const w = parseFloat(whMatch[1]);
          const h = parseFloat(whMatch[2]);
          if (Math.abs(w) > 1e-4 && Math.abs(h) > 1e-4) {
            const p0 = c.points[0];
            handleCommandPoint({ x: p0.x + w, y: p0.y + h }, null);
          } else {
            appendLog('RECTANG: Width and height must be non-zero.', 'error');
          }
          return;
        }
      }

      // Chamfer asymmetric D1,D2 or "D1 D2" pair input (e.g. "100,200" or "100 200")
      if (c.id === 'CHAMFER') {
        const pairMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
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

      // Table rows,cols pair input (e.g. "5,4")
      if (c.id === 'TABLE') {
        const pairMatch = trimmed.match(/^(\d+)\s*,\s*(\d+)$/);
        if (pairMatch) {
          const r = Math.max(1, Math.min(40, parseInt(pairMatch[1], 10)));
          const col = Math.max(1, Math.min(20, parseInt(pairMatch[2], 10)));
          setActiveCommand({ ...c, numericParam: r, numericParam2: col });
          appendLog(`TABLE dimensions set to ${r} rows × ${col} cols. Click insertion point.`, 'info');
          return;
        }
      }

      // Numeric parameter overrides for active commands
      const numVal = parseFloat(trimmed);
      if (/^-?\d+(?:\.\d+)?$/.test(trimmed) && Number.isFinite(numVal)) {
        if (c.id === 'CALIBRATE' && c.points.length === 2) {
          if (numVal <= 0) {
            appendLog('CALIBRATE: True real-world distance must be greater than zero.', 'error');
            return;
          }
          const base = c.points[0];
          const measured = Math.max(1e-6, dist(base, c.points[1]));
          const factor = numVal / measured;
          const selSet = new Set(c.selectedIdsAtStart);
          updateSpaceEntities(
            (ents) =>
              ents.map((e) => {
                if (isLayerLocked(e.layerId)) return e;
                if (selSet.size > 0 && !selSet.has(e.id)) return e;
                return scaleEntity(e, base, factor);
              }),
            true
          );
          appendLog(
            `CALIBRATE: Scaled ${selSet.size > 0 ? `${selSet.size} selected object(s)` : 'all unlocked geometry'} by ${factor.toFixed(5)}x.`,
            'info'
          );
          setActiveCommand(null);
          return;
        }
        if (c.id === 'REVCLOUD' && c.points.length === 0) {
          if (numVal <= 0) {
            appendLog('REVCLOUD: Arc chord size must be positive.', 'error');
            return;
          }
          setActiveCommand({ ...c, numericParam: numVal });
          appendLog(`REVCLOUD arc chord set to ${numVal}. Click corners.`, 'info');
          return;
        }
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
          updateSpaceEntities(
            (ents) => [
              ...ents,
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
            true
          );
          appendLog(`ARC: Created ${numVal}° arc.`, 'info');
          setActiveCommand(null);
          return;
        }
        if (c.id === 'ROTATE' && c.points.length === 1) {
          const base = c.points[0];
          const selSet = new Set(c.selectedIdsAtStart);
          if (c.copyMode) {
            updateSpaceEntities(
              (ents) => [
                ...ents,
                ...ents
                  .filter((e) => selSet.has(e.id))
                  .map((e) => ({ ...rotateEntity(e, base, degToRad(numVal)), id: createId(e.type) })),
              ],
              true
            );
          } else {
            updateSpaceEntities(
              (ents) =>
                ents.map((e) =>
                  selSet.has(e.id) && !isLayerLocked(e.layerId) ? rotateEntity(e, base, degToRad(numVal)) : e
                ),
              true
            );
          }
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
          if (c.copyMode) {
            updateSpaceEntities(
              (ents) => [
                ...ents,
                ...ents
                  .filter((e) => selSet.has(e.id))
                  .map((e) => ({ ...scaleEntity(e, base, factor), id: createId(e.type) })),
              ],
              true
            );
          } else {
            updateSpaceEntities(
              (ents) =>
                ents.map((e) =>
                  selSet.has(e.id) && !isLayerLocked(e.layerId) ? scaleEntity(e, base, factor) : e
                ),
              true
            );
          }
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
          c.id === 'BHATCH' ||
          c.id === 'GRADIENT' ||
          c.id === 'DIVIDE' ||
          c.id === 'MEASURE' ||
          c.id === 'ARRAYPATH' ||
          c.id === 'DIMSPACE' ||
          c.id === 'DIMEDIT_OBLIQUE' ||
          c.id === 'BREAKLINE' ||
          c.id === '3DPOLY' ||
          (c.id === 'MLINE' && c.points.length === 0)
        ) {
          if (
            (c.id === 'OFFSET' ||
              c.id === 'HATCH' ||
              c.id === 'BHATCH' ||
              c.id === 'GRADIENT' ||
              c.id === 'MLINE' ||
              c.id === 'MEASURE' ||
              c.id === 'BREAKLINE') &&
            numVal <= 0
          ) {
            appendLog(`${c.id}: Value must be positive.`, 'error');
            return;
          }
          if ((c.id === 'FILLET' || c.id === 'CHAMFER') && numVal < 0) {
            appendLog(`${c.id}: Value cannot be negative.`, 'error');
            return;
          }
          setActiveCommand({
            ...c,
            numericParam: numVal,
            numericParam2: c.id === 'CHAMFER' || c.id === 'OFFSET' || c.id === 'FILLET' || c.id === 'LENGTHEN' || c.id === 'MLINE' ? numVal : c.numericParam2,
            throughMode: c.id === 'OFFSET' ? false : c.throughMode,
          });
          appendLog(`${c.id} parameter set to ${numVal}.`, 'info');
          return;
        }
      }

      const lastPt =
        activeCommand.points.length > 0
          ? activeCommand.points[activeCommand.points.length - 1]
          : null;
      const effectiveCursor = snapResultRef.current ? snapResultRef.current.point : cursorWorldRef.current;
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
      applyWorkspaceProfileById,
      baseEntityProps,
      confirmSelectionStep,
      doc.settings,
      executeDispatchedCommand,
      finishMultiPointCommand,
      handleCommandPoint,
      isLayerLocked,
      lastCommandId,
      openSystemModal,
      startCommand,
      updateLeaderDraftOpts,
      updateSpaceEntities,
    ]
  );

  const cursorSpec = useMemo(
    () =>
      getCommandCursorSpec(
        activeCommand?.id ?? null,
        activeCommand?.step ?? 0,
        activeCommand?.points.length ?? 0,
        Boolean(activeCommand?.dimSelectObj)
      ),
    [activeCommand]
  );

  // Trigger canvas redraw whenever persistent CAD/layout/selection state changes
  useEffect(() => {
    scheduleCanvasRender();
  }, [
    activeCommand,
    activeViewportId,
    camera,
    doc,
    isPointerOverCanvas,
    resolvedPlatform,
    scheduleCanvasRender,
    searchHighlightWorld,
    selectedIds,
    selectedViewportId,
    touchCrosshairMode,
    windowWidth,
  ]);

  // Global keyboard shortcuts (ESC, Ctrl+N, Ctrl+F, Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+C, Ctrl+V, Delete, F1/F3/F7/F8/F9/F10/F11/F12)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey !== shiftKeyPressedRef.current) {
        shiftKeyPressedRef.current = e.shiftKey;
        const cmdId = activeCommandRef.current?.id;
        if (cmdId === 'TRIM' || cmdId === 'EXTEND') scheduleCanvasRender();
      }
      const target = e.target as HTMLElement | null;
      const inInput = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if (e.key === 'Escape') {
        cancelCameraAnimation(true);
        if (anipathStateRef.current?.active) {
          stopAnipath();
          appendLog('ANIPATH: Motion path playback stopped.', 'info');
        }
        setContextMenu(null);
        setLayoutContextMenu(null);
        setEditingLayoutId(null);
        setSearchHighlightWorld(null);
        if (selectionCycleMenu) {
          setSelectionCycleMenu(null);
          selectionCycleHoverIdRef.current = null;
          scheduleCanvasRender();
          return;
        }
        if (selectionBoxRef.current || selectionLassoRef.current) {
          selectionBoxRef.current = null;
          selectionLassoRef.current = null;
          selectionBoxDraggingRef.current = false;
          selectionBoxIgnoreNextMouseUpRef.current = false;
          setIsTwoClickBoxSelecting(false);
          scheduleCanvasRender();
          return;
        }
        if (findBarOpen) {
          setFindBarOpen(false);
          return;
        }
        if (spotTextEdit) {
          setSpotTextEdit(null);
          return;
        }
        if (leaderEditorState || systemModalState || textModalPrompt || arrayModalOpen || activeModal) {
          setLeaderEditorState(null);
          setSystemModalState(null);
          setTextModalPrompt(null);
          setArrayModalOpen(false);
          setActiveModal(null);
          return;
        }
        if (gripDragRef.current?.active) {
          const snapDoc = gripDragRef.current.snapshotDoc;
          gripDragRef.current = null;
          hotGripRef.current = null;
          docRef.current = snapDoc;
          setDoc(snapDoc);
          appendLog('** STRETCH ** Vertex move cancelled.', 'info');
          scheduleCanvasRender();
          return;
        }
        if (viewportGripDragRef.current?.active) {
          const snapDoc = viewportGripDragRef.current.snapshotDoc;
          viewportGripDragRef.current = null;
          hotViewportGripRef.current = null;
          docRef.current = snapDoc;
          setDoc(snapDoc);
          appendLog('** STRETCH ** Viewport grip move cancelled.', 'info');
          scheduleCanvasRender();
          return;
        }
        if (bodyDragMoveRef.current?.active) {
          const snapDoc = bodyDragMoveRef.current.snapshotDoc;
          bodyDragMoveRef.current = null;
          docRef.current = snapDoc;
          setDoc(snapDoc);
          appendLog('** MOVE ** Drag cancelled.', 'info');
          scheduleCanvasRender();
          return;
        }
        if (activeCommand) {
          setActiveCommand(null);
          appendLog('Command cancelled (*Cancel*).', 'info');
        } else {
          setMeasureResult(null);
          setSelectedIds(new Set());
          selectedViewportIdRef.current = null;
          setSelectedViewportId(null);
        }
        return;
      }

      if (
        (e.key === 'Tab' || (e.key === ' ' && e.shiftKey)) &&
        !inInput &&
        !activeModal &&
        !leaderEditorState &&
        !textModalPrompt &&
        !arrayModalOpen &&
        (!activeCommand || isSelectionPhase(activeCommand))
      ) {
        const currentDoc = docRef.current;
        const effCam = getEffectiveCamera(currentDoc, cameraRef.current, activeViewportIdRef.current);
        const pickPx = computeEffectivePickTolerancePx(currentDoc.settings.pickboxSize, false);
        const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
        const hits = hitTestAllEntities(cursorWorldRef.current, selectable, pickPx / effCam.zoom, currentDoc.blocks);
        if (hits.length > 0) {
          e.preventDefault();
          const currentPreviewId = selectionCycleHoverIdRef.current || hoveredIdRef.current;
          const curIdx = currentPreviewId ? hits.findIndex((h) => h.id === currentPreviewId) : -1;
          const nextIdx = curIdx >= 0 ? (curIdx + 1) % hits.length : 0;
          const picked = hits[nextIdx];
          selectionCycleIndexRef.current = nextIdx;
          selectionCycleHoverIdRef.current = picked.id;
          hoveredIdRef.current = picked.id;
          overlapCountRef.current = hits.length;
          lastHoverTooltipIdRef.current = picked.id;
          const layerObj = currentDoc.layers.find((l) => l.id === picked.layerId);
          const layerName = layerObj?.name || picked.layerId;
          const isLocked = Boolean(layerObj?.locked);
          const scr = cursorScreenRef.current || { x: 80, y: 80 };
          const rect = canvasRef.current?.getBoundingClientRect();
          if (currentDoc.settings.hoverTooltipEnabled !== false) {
            setHoverTooltip({
              screenX: (rect?.left ?? 0) + scr.x,
              screenY: (rect?.top ?? 0) + scr.y,
              summary: formatEntityHoverSummary(picked, layerName, currentDoc.settings.units, currentDoc.blocks, isLocked),
              overlapIndex: nextIdx + 1,
              overlapTotal: hits.length,
            });
          }
          scheduleCanvasRender();
          appendLog(
            `Preview (${nextIdx + 1}/${hits.length}): ${picked.type.toUpperCase()} on "${layerName}" — left-click to select.`,
            'info'
          );
          return;
        }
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        startCommand('OPEN');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        startCommand(e.shiftKey ? 'SAVEAS' : 'SAVE');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPlanProfileSplitOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setActiveModal('print');
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        setCivilToolspaceOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (uiShell === 'studio') {
          setStudioPaletteOpen((v) => !v);
        } else {
          startCommand('HYPERLINK');
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        setCleanScreen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '9') {
        e.preventDefault();
        setShowCommandLine((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === '/' || e.key === '?')) {
        e.preventDefault();
        setStudioShortcutsOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        if (autoHideTimerRef.current !== null) {
          window.clearTimeout(autoHideTimerRef.current);
          autoHideTimerRef.current = null;
        }
        setActiveAutoHide(null);
        const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
        const anyPinnedRight = RIGHT_STRIP_PANEL_ORDER.some((pid) => {
          const st = studioDockLayoutRef.current.items[pid];
          return st && st.visible && st.dock === linkedSide && !st.autoHide;
        });
        if (anyPinnedRight) {
          const activeId =
            RIGHT_STRIP_PANEL_ORDER.find((pid) => {
              const st = studioDockLayoutRef.current.items[pid];
              return st && st.visible && st.dock === linkedSide && !st.autoHide;
            }) ?? selectedRightPanelIdRef.current ?? 'panel_layers';
          setSelectedRightPanelId(activeId);
          setRightAutoHideMode(true);
          setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, activeId));
        } else {
          const target = selectedRightPanelIdRef.current ?? 'panel_layers';
          setSelectedRightPanelId(target);
          setRightAutoHideMode(false);
          setStudioDockLayout((prev) => activateSingleSidePanel(prev, target, linkedSide));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && ['1', '2', '3', '4', '5', '6', '7'].includes(e.key)) {
        const panelMap: Record<string, StudioDockItemId> = {
          '1': 'panel_properties',
          '2': 'panel_blocks',
          '3': 'panel_actions',
          '4': 'panel_drawings',
          '5': 'panel_platform',
          '6': 'panel_command',
          '7': 'panel_layers',
        };
        const panelId = panelMap[e.key];
        if (panelId) {
          e.preventDefault();
          if (autoHideTimerRef.current !== null) {
            window.clearTimeout(autoHideTimerRef.current);
            autoHideTimerRef.current = null;
          }
          setActiveAutoHide(null);
          const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
          const cur = studioDockLayoutRef.current.items[panelId];
          const isExpanded = Boolean(cur && cur.visible && cur.dock === linkedSide && !cur.autoHide);
          if (isExpanded) {
            setSelectedRightPanelId(null);
            setRightAutoHideMode(false);
            setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, panelId));
          } else {
            setSelectedRightPanelId(panelId);
            setRightAutoHideMode(false);
            setStudioDockLayout((prev) => activateSingleSidePanel(prev, panelId, linkedSide));
          }
          if (panelId === 'panel_layers') {
            setRightTab('layers');
            setShowRightPanels(true);
          } else if (panelId === 'panel_properties') {
            setRightTab('properties');
            setShowRightPanels(true);
          }
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !inInput) {
        e.preventDefault();
        setSelectedIds(new Set(visibleEntities.map((ent) => ent.id)));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x' && !inInput) {
        e.preventDefault();
        if (e.shiftKey) {
          startCommand('CUTBASE');
        } else {
          const spaceEnts = getSpaceEntities(docRef.current);
          performCutClipboard(spaceEnts.filter((ent) => selectedIds.has(ent.id)), null);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !inInput) {
        if (e.shiftKey) {
          e.preventDefault();
          startCommand('COPYBASE');
          return;
        }
        const spaceEnts = getSpaceEntities(docRef.current);
        performCopyClipboard(spaceEnts.filter((ent) => selectedIds.has(ent.id)), null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !inInput && clipboard.length > 0) {
        e.preventDefault();
        if (e.shiftKey) {
          startCommand('PASTEBLOCK');
        } else {
          startCommand('PASTECLIP');
        }
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && !inInput) {
        if (selectedIds.size > 0) {
          e.preventDefault();
          startCommand('ERASE');
          return;
        }
        if (selectedSolidIds.size > 0) {
          e.preventDefault();
          const toRemove = new Set(selectedSolidIds);
          updateDocument(
            (prev) => ({
              ...prev,
              solids3d: (prev.solids3d || []).filter((s) => !toRemove.has(s.id) || s.locked),
            }),
            true
          );
          setSelectedSolidIds(new Set());
          appendLog(`Deleted ${toRemove.size} selected 3D solid(s).`, 'info');
          return;
        }
        if (selectedViewportId && !activeViewportId) {
          e.preventDefault();
          const delVpId = selectedViewportId;
          updateDocument(
            (prev) => ({
              ...prev,
              layouts: prev.layouts.map((l) =>
                l.id === prev.activeLayoutId
                  ? { ...l, viewports: l.viewports.filter((v) => v.id !== delVpId) }
                  : l
              ),
            }),
            true
          );
          selectedViewportIdRef.current = null;
          setSelectedViewportId(null);
          appendLog('Deleted selected Paper Space viewport.', 'info');
          return;
        }
      }
      const isSpace = e.key === ' ' || e.code === 'Space';
      if (isSpace && !inInput && (selectionBoxRef.current || selectionLassoRef.current)) {
        e.preventDefault();
        if (selectionBoxRef.current) {
          const box = selectionBoxRef.current;
          selectionLassoRef.current = {
            startScreen: box.startScreen,
            pointsScreen: [box.startScreen, box.currentScreen],
            isCrossing: box.currentScreen.x < box.startScreen.x,
            subtract: box.subtract,
          };
          selectionBoxRef.current = null;
        } else if (selectionLassoRef.current) {
          const lasso = selectionLassoRef.current;
          const tail = lasso.pointsScreen[lasso.pointsScreen.length - 1] || lasso.startScreen;
          selectionBoxRef.current = {
            startScreen: lasso.startScreen,
            currentScreen: tail,
            subtract: lasso.subtract,
          };
          selectionLassoRef.current = null;
        }
        scheduleCanvasRender();
        return;
      }
      if ((e.key === 'Enter' || isSpace) && !inInput && !activeModal && !leaderEditorState && !textModalPrompt && !arrayModalOpen) {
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
      if (e.key === 'F2') {
        e.preventDefault();
        setCivilStudioTab((prev) => (prev === 'panorama' ? null : 'panorama'));
        return;
      }
      if (e.key === 'F3') toggle('osnap');
      if (e.key === 'F7') toggle('grid');
      if (e.key === 'F8') toggle('ortho');
      if (e.key === 'F9') toggle('snap');
      if (e.key === 'F10') toggle('polar');
      if (e.key === 'F11') toggle('otrack');
      if (e.key === 'F12') toggle('dynInput');

      // User-customized keyboard shortcuts from Keyboard Shortcut Manager
      if (!activeModal && !leaderEditorState && !textModalPrompt && !arrayModalOpen) {
        const matched = matchKeyboardEventToShortcut(e, customShortcutsRef.current, inInput);
        if (matched) {
          const cmd = matched.command.toUpperCase();
          if (cmd === 'PALETTE') {
            e.preventDefault();
            setStudioPaletteOpen((v) => !v);
            return;
          }
          if (cmd === 'SHORTCUTS') {
            e.preventDefault();
            setStudioShortcutsOpen((v) => !v);
            return;
          }
          if (cmd === 'SAVE') {
            e.preventDefault();
            startCommand('SAVE');
            return;
          }
          if (cmd === 'COMMANDLINE') {
            e.preventDefault();
            setShowCommandLine((v) => !v);
            return;
          }
          if (cmd === 'CLEANSCREEN') {
            e.preventDefault();
            setCleanScreen((v) => !v);
            return;
          }
          if (cmd === 'CIVIL_TOOLSPACE') {
            e.preventDefault();
            setCivilToolspaceOpen((v) => !v);
            return;
          }
          if (cmd === 'PLAN_PROFILE') {
            e.preventDefault();
            setPlanProfileSplitOpen((v) => !v);
            return;
          }
          if (cmd === 'CYCLE_SEL_FILTER') {
            e.preventDefault();
            const curIdx = SELECTION_TYPE_FILTER_OPTIONS.findIndex((o) => o.id === selectionTypeFilterRef.current);
            const nextOpt = SELECTION_TYPE_FILTER_OPTIONS[(curIdx + 1) % SELECTION_TYPE_FILTER_OPTIONS.length];
            selectionTypeFilterRef.current = nextOpt.id;
            setSelectionTypeFilter(nextOpt.id);
            appendLog(`Selection filter: ${nextOpt.label}.`, 'info');
            scheduleCanvasRender();
            return;
          }
          if (cmd === 'INVERT_SELECTION') {
            e.preventDefault();
            const selectable = filterSelectableEntities(visibleEntitiesRef.current, selectionTypeFilterRef.current);
            const cur = selectedIdsRef.current;
            const next = new Set<string>();
            for (const ent of selectable) {
              if (!cur.has(ent.id)) next.add(ent.id);
            }
            selectedIdsRef.current = next;
            setSelectedIds(next);
            appendLog(`Inverted selection: ${next.size} object(s) selected.`, 'info');
            scheduleCanvasRender();
            return;
          }
          if (cmd === 'DRAWING_DIFF') {
            e.preventDefault();
            setStudioPlatformHubTab('diff');
            return;
          }
          if (cmd === 'TOGGLE_AUTOHIDE') {
            e.preventDefault();
            if (autoHideTimerRef.current !== null) {
              window.clearTimeout(autoHideTimerRef.current);
              autoHideTimerRef.current = null;
            }
            setActiveAutoHide(null);
            const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
            const anyPinnedRight = RIGHT_STRIP_PANEL_ORDER.some((pid) => {
              const st = studioDockLayoutRef.current.items[pid];
              return st && st.visible && st.dock === linkedSide && !st.autoHide;
            });
            if (anyPinnedRight) {
              const activeId =
                RIGHT_STRIP_PANEL_ORDER.find((pid) => {
                  const st = studioDockLayoutRef.current.items[pid];
                  return st && st.visible && st.dock === linkedSide && !st.autoHide;
                }) ?? selectedRightPanelIdRef.current ?? 'panel_layers';
              setSelectedRightPanelId(activeId);
              setRightAutoHideMode(true);
              setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, activeId));
            } else {
              const target = selectedRightPanelIdRef.current ?? 'panel_layers';
              setSelectedRightPanelId(target);
              setRightAutoHideMode(false);
              setStudioDockLayout((prev) => activateSingleSidePanel(prev, target, linkedSide));
            }
            return;
          }
          if (cmd.startsWith('PANEL_')) {
            const panelId = cmd.toLowerCase() as StudioDockItemId;
            if (RIGHT_STRIP_PANEL_ORDER.includes(panelId)) {
              e.preventDefault();
              if (autoHideTimerRef.current !== null) {
                window.clearTimeout(autoHideTimerRef.current);
                autoHideTimerRef.current = null;
              }
              setActiveAutoHide(null);
              const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
              const cur = studioDockLayoutRef.current.items[panelId];
              const isExpanded = Boolean(cur && cur.visible && cur.dock === linkedSide && !cur.autoHide);
              if (isExpanded) {
                setSelectedRightPanelId(null);
                setRightAutoHideMode(false);
                setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, panelId));
              } else {
                setSelectedRightPanelId(panelId);
                setRightAutoHideMode(false);
                setStudioDockLayout((prev) => activateSingleSidePanel(prev, panelId, linkedSide));
              }
              return;
            }
          }
          const hasModifier = e.ctrlKey || e.metaKey || e.altKey;
          if (!inInput || hasModifier) {
            e.preventDefault();
            startCommand(cmd as CadCommandId);
            return;
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.shiftKey !== shiftKeyPressedRef.current) {
        shiftKeyPressedRef.current = e.shiftKey;
        const cmdId = activeCommandRef.current?.id;
        if (cmdId === 'TRIM' || cmdId === 'EXTEND') scheduleCanvasRender();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeCommand,
    activeModal,
    activeViewportId,
    appendLog,
    arrayModalOpen,
    clipboard,
    createNewDwgTab,
    findBarOpen,
    finishMultiPointCommand,
    getSpaceEntities,
    handleRedo,
    handleUndo,
    lastCommandId,
    leaderEditorState,
    performCopyClipboard,
    performCutClipboard,
    selectedIds,
    selectedViewportId,
    selectionCycleMenu,
    spotTextEdit,
    startCommand,
    systemModalState,
    textModalPrompt,
    updateDocument,
    updateSpaceEntities,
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

  const updatePointerAndSnap = (scr: Point2D, hitPx?: number) => {
    const currentDoc = docRef.current;
    const resolvedHitPx = hitPx ?? computeEffectivePickTolerancePx(currentDoc.settings.pickboxSize, false);
    const effCam = getEffectiveCamera(currentDoc, cameraRef.current, activeViewportIdRef.current);
    cursorScreenRef.current = scr;
    const w = screenToWorld(scr, effCam);
    cursorWorldRef.current = w;

    if (isPanningRef.current || isWheelZoomingRef.current) {
      snapResultRef.current = null;
      hoveredIdRef.current = null;
      overlapCountRef.current = 0;
      updateCoordDom(w, currentDoc.settings);
      scheduleCanvasRender();
      return { w, snap: null, effCam };
    }

    const cmd = activeCommandRef.current;
    const lastPt = cmd && cmd.points.length > 0 ? cmd.points[cmd.points.length - 1] : null;
    const shouldSnap = Boolean(cmd || gripDragRef.current?.active || viewportGripDragRef.current?.active);
    const snap = shouldSnap
      ? resolveSnapPoint(
          w,
          visibleEntities,
          currentDoc.settings,
          Math.max(14, resolvedHitPx + 4) / effCam.zoom,
          lastPt,
          [],
          currentDoc.blocks
        )
      : null;
    snapResultRef.current = snap;
    updateCoordDom(snap ? snap.point : w, currentDoc.settings);

    if (isSelectionPreviewAllowed(currentDoc, cmd) && (!cmd || isSelectionPhase(cmd) || PICK_TARGET_COMMANDS.has(cmd.id))) {
      const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
      const hits = hitTestAllEntities(w, selectable, resolvedHitPx / effCam.zoom, currentDoc.blocks);
      const prevCycleId = selectionCycleHoverIdRef.current;
      const matchedCycle = prevCycleId ? hits.find((h) => h.id === prevCycleId) : undefined;
      const activeHit = matchedCycle || hits[0] || null;
      if (!matchedCycle) {
        selectionCycleHoverIdRef.current = null;
      }
      hoveredIdRef.current = activeHit?.id || null;
      overlapCountRef.current = hits.length;

      const suppressTooltip =
        currentDoc.settings.hoverTooltipEnabled === false ||
        Boolean(selectionBoxRef.current) ||
        Boolean(selectionLassoRef.current) ||
        Boolean(gripDragRef.current?.active) ||
        Boolean(viewportGripDragRef.current?.active) ||
        Boolean(bodyDragMoveRef.current?.active);

      if (activeHit && !suppressTooltip) {
        const activeIdx = Math.max(0, hits.findIndex((h) => h.id === activeHit.id));
        const rect = canvasRef.current?.getBoundingClientRect();
        const layerObj = currentDoc.layers.find((l) => l.id === activeHit.layerId);
        const layerName = layerObj?.name || activeHit.layerId;
        const isLocked = Boolean(layerObj?.locked);
        lastHoverTooltipIdRef.current = activeHit.id;
        setHoverTooltip({
          screenX: (rect?.left ?? 0) + scr.x,
          screenY: (rect?.top ?? 0) + scr.y,
          summary: formatEntityHoverSummary(activeHit, layerName, currentDoc.settings.units, currentDoc.blocks, isLocked),
          overlapIndex: activeIdx + 1,
          overlapTotal: hits.length,
        });
      } else if (lastHoverTooltipIdRef.current !== null) {
        lastHoverTooltipIdRef.current = null;
        setHoverTooltip(null);
      }
    } else {
      hoveredIdRef.current = null;
      overlapCountRef.current = 0;
      selectionCycleHoverIdRef.current = null;
      if (lastHoverTooltipIdRef.current !== null) {
        lastHoverTooltipIdRef.current = null;
        setHoverTooltip(null);
      }
    }

    scheduleCanvasRender();
    return { w, snap, effCam };
  };

  const applyBoxSelectionRange = (
    startScr: Point2D,
    endScr: Point2D,
    keepExisting: boolean,
    subtractMode = false,
    forceCrossing?: boolean
  ) => {
    const currentDoc = docRef.current;
    const effCam = getEffectiveCamera(currentDoc, cameraRef.current, activeViewportIdRef.current);
    const w1 = screenToWorld(startScr, effCam);
    const w2 = screenToWorld(endScr, effCam);
    const box: BBox = {
      minX: Math.min(w1.x, w2.x),
      minY: Math.min(w1.y, w2.y),
      maxX: Math.max(w1.x, w2.x),
      maxY: Math.max(w1.y, w2.y),
    };
    const isCrossing = forceCrossing !== undefined ? forceCrossing : endScr.x < startScr.x;
    const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
    const matched = selectEntitiesInBox(selectable, box, isCrossing, currentDoc.blocks);
    const matchedGroupExpanded = expandSelectionIdsWithGroups(
      matched.map((m) => m.id),
      currentDoc.groups,
      currentDoc.settings.pickStyleGroup !== false
    );

    const prevSnap = selectedIdsRef.current;
    const next = new Set(subtractMode || keepExisting ? prevSnap : []);
    if (subtractMode) {
      for (const id of matchedGroupExpanded) next.delete(id);
    } else {
      for (const id of matchedGroupExpanded) next.add(id);
    }

    const cmd = activeCommandRef.current;
    const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
    const inPaperSpace = Boolean(lay && !lay.isModel && !activeViewportIdRef.current);
    let matchedViewport: PaperViewport | null = null;
    if (inPaperSpace && lay && !isSelectionPhase(cmd)) {
      const { height: sheetH } = getPaperSheetSizeMm(lay);
      for (let i = lay.viewports.length - 1; i >= 0; i--) {
        const vp = lay.viewports[i];
        const vpBounds = getViewportWorldBounds(vp, sheetH);
        if (boxMatchesBounds(vpBounds, box, isCrossing)) {
          matchedViewport = vp;
          break;
        }
      }
      if (matchedViewport) {
        selectedViewportIdRef.current = matchedViewport.id;
        setSelectedViewportId(matchedViewport.id);
      } else if (!keepExisting || matched.length > 0) {
        selectedViewportIdRef.current = null;
        setSelectedViewportId(null);
      }
    } else if (matched.length > 0 && selectedViewportIdRef.current) {
      selectedViewportIdRef.current = null;
      setSelectedViewportId(null);
    }

    selectedIdsRef.current = next;
    setSelectedIds(next);
    if (cmd && isSelectionPhase(cmd)) {
      const updatedCmd: ActiveCommandSession = {
        ...cmd,
        subSelectMode: null,
        points: [],
        selectedIdsAtStart: Array.from(next),
        selectionUndoStack: [...(cmd.selectionUndoStack || []).slice(-19), Array.from(prevSnap)],
      };
      activeCommandRef.current = updatedCmd;
      setActiveCommand(updatedCmd);
    }
    appendLog(
      `${isCrossing ? 'Crossing (R→L)' : 'Window (L→R)'}${subtractMode ? ' Subtract' : ''}: ${
        subtractMode ? 'removed' : 'selected'
      } ${matched.length} object(s)${matchedViewport ? ' + 1 viewport' : ''} (${next.size} total).`,
      'info'
    );
  };

  const applyLassoSelectionRange = (
    pointsScr: Point2D[],
    isCrossing: boolean,
    keepExisting: boolean,
    subtractMode = false
  ) => {
    if (pointsScr.length < 3) return;
    const currentDoc = docRef.current;
    const effCam = getEffectiveCamera(currentDoc, cameraRef.current, activeViewportIdRef.current);
    const worldPoly = pointsScr.map((p) => screenToWorld(p, effCam));
    const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
    const matched = selectEntitiesInPolygon(selectable, worldPoly, isCrossing, currentDoc.blocks);
    const expanded = expandSelectionIdsWithGroups(
      matched.map((m) => m.id),
      currentDoc.groups,
      currentDoc.settings.pickStyleGroup !== false
    );
    const prevSnap = selectedIdsRef.current;
    const next = new Set(subtractMode || keepExisting ? prevSnap : []);
    if (subtractMode) {
      for (const id of expanded) next.delete(id);
    } else {
      for (const id of expanded) next.add(id);
    }
    selectedIdsRef.current = next;
    setSelectedIds(next);
    const cmd = activeCommandRef.current;
    if (cmd && isSelectionPhase(cmd)) {
      const updatedCmd: ActiveCommandSession = {
        ...cmd,
        subSelectMode: null,
        points: [],
        selectedIdsAtStart: Array.from(next),
        selectionUndoStack: [...(cmd.selectionUndoStack || []).slice(-19), Array.from(prevSnap)],
      };
      activeCommandRef.current = updatedCmd;
      setActiveCommand(updatedCmd);
    }
    appendLog(
      `${isCrossing ? 'Crossing Lasso' : 'Window Lasso'}${subtractMode ? ' Subtract' : ''}: ${
        subtractMode ? 'removed' : 'selected'
      } ${matched.length} object(s) (${next.size} total).`,
      'info'
    );
  };

  const selectEntityViaPick = (
    pickedId: string,
    shiftKey: boolean,
    inCmdSelect: boolean,
    altSubtract = false
  ) => {
    if (!inCmdSelect && selectedViewportIdRef.current) {
      selectedViewportIdRef.current = null;
      setSelectedViewportId(null);
    }
    const currentDoc = docRef.current;
    const pickAdd = resolvePickAddMode(currentDoc, multiSelectMode);
    const cmd = activeCommandRef.current;
    const cmdSubMode: 'add' | 'remove' = inCmdSelect && cmd?.selectRemoveMode ? 'remove' : 'add';
    const effectiveShift = inCmdSelect ? shiftKey || altSubtract : shiftKey;
    const prev = selectedIdsRef.current;
    const { nextSelectedIds } = applyPickToSelection({
      currentSelectedIds: prev,
      pickedId,
      groups: currentDoc.groups,
      pickStyleGroup: currentDoc.settings.pickStyleGroup !== false,
      pickAdd,
      shiftKey: effectiveShift,
      inCmdSelect,
      cmdSubMode,
    });
    selectedIdsRef.current = nextSelectedIds;
    setSelectedIds(nextSelectedIds);
    if (inCmdSelect && cmd && isSelectionPhase(cmd)) {
      const updatedCmd: ActiveCommandSession = {
        ...cmd,
        selectedIdsAtStart: Array.from(nextSelectedIds),
        selectionUndoStack: [...(cmd.selectionUndoStack || []).slice(-19), Array.from(prev)],
      };
      activeCommandRef.current = updatedCmd;
      setActiveCommand(updatedCmd);
    }
    scheduleCanvasRender();
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    setContextMenu(null);
    setLayoutContextMenu(null);
    setSelectionCycleMenu(null);
    selectionCycleHoverIdRef.current = null;
    const scr = getCanvasPoint(e.clientX, e.clientY);

    // Middle click or active PAN tool -> Pan viewport
    if (e.button === 1 || (e.button === 0 && activeCommand?.id === 'PAN')) {
      e.preventDefault();
      cancelCameraAnimation(false);
      stopAnipath();
      if (selectionBoxRef.current || selectionLassoRef.current) {
        selectionBoxRef.current = null;
        selectionLassoRef.current = null;
        selectionBoxDraggingRef.current = false;
        selectionBoxIgnoreNextMouseUpRef.current = false;
        setIsTwoClickBoxSelecting(false);
      }
      panStateRef.current = { active: true, lastX: scr.x, lastY: scr.y };
      isPanningRef.current = true;
      setIsPanning(true);
      return;
    }

    if (e.button !== 0) return;

    const currentDoc = docRef.current;
    const { w, snap, effCam } = updatePointerAndSnap(scr);
    const resolvedPt = snap ? snap.point : w;

    // Manual Click-to-Move Vertex Grip: 2nd click places the active vertex
    if (gripDragRef.current?.active) {
      const { entityId, gripIndex, snapshotDoc } = gripDragRef.current;
      const activeLay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      const nextDoc: DrawingDocument =
        !activeLay || activeLay.isModel || activeViewportIdRef.current
          ? {
              ...currentDoc,
              entities: syncAssociativeDimensions(
                currentDoc.entities.map((ent) =>
                  ent.id === entityId ? updateEntityGrip(ent, gripIndex, resolvedPt) : ent
                )
              ),
            }
          : {
              ...currentDoc,
              layouts: currentDoc.layouts.map((l) =>
                l.id === activeLay.id
                  ? {
                      ...l,
                      paperEntities: syncAssociativeDimensions(
                        (l.paperEntities || []).map((ent) =>
                          ent.id === entityId ? updateEntityGrip(ent, gripIndex, resolvedPt) : ent
                        )
                      ),
                    }
                  : l
              ),
            };
      docRef.current = nextDoc;
      gripDragRef.current = null;
      hotGripRef.current = null;
      setDoc(nextDoc);
      const undoLimit = snapshotDoc.entities.length > 100000 ? 3 : snapshotDoc.entities.length > 25000 ? 8 : MAX_UNDO;
      setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapshotDoc]);
      setRedoStack([]);
      setIsDirty(true);
      appendLog(
        `** STRETCH ** Vertex placed at (${resolvedPt.x.toFixed(3)}, ${resolvedPt.y.toFixed(3)}).`,
        'command'
      );
      scheduleCanvasRender();
      return;
    }

    if (viewportGripDragRef.current?.active) {
      const { viewportId, gripIndex, snapshotDoc } = viewportGripDragRef.current;
      const activeLay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      if (activeLay && !activeLay.isModel) {
        const { height: sheetH } = getPaperSheetSizeMm(activeLay);
        const paperPt = screenToWorld(scr, cameraRef.current);
        const nextDoc: DrawingDocument = {
          ...currentDoc,
          layouts: currentDoc.layouts.map((l) =>
            l.id === activeLay.id
              ? {
                  ...l,
                  viewports: l.viewports.map((vp) =>
                    vp.id === viewportId ? updatePaperViewportGrip(vp, gripIndex, paperPt, sheetH) : vp
                  ),
                }
              : l
          ),
        };
        docRef.current = nextDoc;
        setDoc(nextDoc);
      }
      viewportGripDragRef.current = null;
      hotViewportGripRef.current = null;
      const undoLimit = snapshotDoc.entities.length > 100000 ? 3 : snapshotDoc.entities.length > 25000 ? 8 : MAX_UNDO;
      setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapshotDoc]);
      setRedoStack([]);
      setIsDirty(true);
      scheduleCanvasRender();
      return;
    }

    // AutoCAD 2-Click Selection Completion (Click 2 finishes active Window / Crossing box)
    if (selectionBoxRef.current && (!activeCommand || isSelectionPhase(activeCommand))) {
      const box = selectionBoxRef.current;
      const movedPx = Math.hypot(scr.x - box.startScreen.x, scr.y - box.startScreen.y);
      const inCmdSelect = Boolean(activeCommand && isSelectionPhase(activeCommand));
      const keepExisting = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode || inCmdSelect;
      const effSubtract = Boolean(inCmdSelect && activeCommand?.selectRemoveMode ? !e.altKey : e.altKey);
      if (movedPx >= 4) {
        applyBoxSelectionRange(box.startScreen, scr, keepExisting, effSubtract, box.forceCrossing);
      } else if (!inCmdSelect && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
        if (selectedViewportIdRef.current) {
          selectedViewportIdRef.current = null;
          setSelectedViewportId(null);
        }
      }
      selectionBoxRef.current = null;
      selectionLassoRef.current = null;
      selectionBoxDraggingRef.current = false;
      selectionBoxIgnoreNextMouseUpRef.current = true;
      setIsTwoClickBoxSelecting(false);
      scheduleCanvasRender();
      return;
    }

    const startBoxOrLasso = (forceSubMode?: 'window' | 'crossing') => {
      const inCmdSelect = Boolean(activeCommand && isSelectionPhase(activeCommand));
      if (!inCmdSelect && !forceSubMode && currentDoc.settings.pickAuto === false) {
        if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
          selectedIdsRef.current = new Set();
          setSelectedIds(new Set());
          if (selectedViewportIdRef.current) {
            selectedViewportIdRef.current = null;
            setSelectedViewportId(null);
          }
          scheduleCanvasRender();
        }
        return;
      }
      const pickDrag: PickDragMode = currentDoc.settings.pickDrag ?? 2;
      const effSubtract = Boolean(inCmdSelect && activeCommand?.selectRemoveMode ? !e.altKey : e.altKey);
      const useLasso = !forceSubMode && Boolean(currentDoc.settings.lassoSelect || (e.ctrlKey && e.altKey));
      if (useLasso) {
        selectionLassoRef.current = {
          startScreen: scr,
          pointsScreen: [scr],
          isCrossing: false,
          subtract: effSubtract,
        };
      } else {
        selectionBoxRef.current = {
          startScreen: scr,
          currentScreen: scr,
          subtract: effSubtract,
          ...(forceSubMode ? { forceCrossing: forceSubMode === 'crossing' } : {}),
        };
      }
      selectionBoxDraggingRef.current = true;
      selectionBoxIgnoreNextMouseUpRef.current = false;
      setIsTwoClickBoxSelecting(pickDrag !== 1);
      scheduleCanvasRender();
    };

    // If in object-selection phase of a Modify/Block/Join/Array/SELECT command
    if (activeCommand && isSelectionPhase(activeCommand)) {
      if (
        activeCommand.subSelectMode === 'fence' ||
        activeCommand.subSelectMode === 'wpolygon' ||
        activeCommand.subSelectMode === 'cpolygon'
      ) {
        const updatedCmd: ActiveCommandSession = {
          ...activeCommand,
          points: [...activeCommand.points, resolvedPt],
        };
        activeCommandRef.current = updatedCmd;
        setActiveCommand(updatedCmd);
        scheduleCanvasRender();
        return;
      }
      if (activeCommand.subSelectMode === 'window' || activeCommand.subSelectMode === 'crossing') {
        startBoxOrLasso(activeCommand.subSelectMode);
        return;
      }
      const clickPickPx = computeEffectivePickTolerancePx(currentDoc.settings.pickboxSize, true);
      const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
      const hits = hitTestAllEntities(w, selectable, clickPickPx / effCam.zoom, currentDoc.blocks);
      const outcome = resolveClickSelectionCandidate({
        hits,
        screenX: e.clientX,
        screenY: e.clientY,
        nowMs: Date.now(),
        selectionCyclingEnabled: currentDoc.settings.selectionCycling !== false,
        explicitPopupRequested: (e.ctrlKey || e.metaKey) && e.shiftKey,
        lastClick: lastPickClickRef.current,
      });
      lastPickClickRef.current = outcome.nextLastClick;
      if (outcome.kind === 'cycle_menu') {
        setSelectionCycleMenu({
          screenX: e.clientX,
          screenY: e.clientY,
          hits,
          additive: e.shiftKey || e.altKey,
          inCmdSelect: true,
        });
        scheduleCanvasRender();
      } else if (outcome.kind === 'pick') {
        if (outcome.cycled && hits.length > 1) {
          const prevHit = hits[(outcome.nextLastClick.cycleIndex - 1 + hits.length) % hits.length];
          const next = new Set(selectedIdsRef.current);
          next.delete(prevHit.id);
          selectedIdsRef.current = next;
          setSelectedIds(next);
          appendLog(`Selection cycled (${outcome.nextLastClick.cycleIndex + 1}/${hits.length}): ${outcome.entity.type.toUpperCase()}.`, 'info');
        }
        selectEntityViaPick(outcome.entity.id, e.shiftKey, true, e.altKey);
      } else {
        startBoxOrLasso();
      }
      return;
    }

    shiftKeyPressedRef.current = e.shiftKey;

    // If an active CAD command is running, handle point input
    if (activeCommand) {
      handleCommandPoint(resolvedPt, snap, 12, w, e.shiftKey);
      return;
    }

    const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
    const inPaperSpace = Boolean(lay && !lay.isModel && !activeViewportIdRef.current);

    // Check Paper Viewport grips when a Paper Viewport is selected (enabled in ALL workspace modes)
    if (inPaperSpace && selectedViewportIdRef.current) {
      const selVp = lay.viewports.find((v) => v.id === selectedViewportIdRef.current);
      if (selVp) {
        const { height: sheetH } = getPaperSheetSizeMm(lay);
        const vpGrips = getPaperViewportGrips(selVp, sheetH);
        for (let gi = 0; gi < vpGrips.length; gi++) {
          const gs = worldToScreen(vpGrips[gi], cameraRef.current);
          if (Math.hypot(gs.x - scr.x, gs.y - scr.y) <= 10) {
            viewportGripDragRef.current = {
              active: true,
              viewportId: selVp.id,
              gripIndex: gi,
              snapshotDoc: currentDoc,
              originWorld: { ...vpGrips[gi] },
              targetWorld: { ...vpGrips[gi] },
              startScreen: { ...scr },
              clickMode: false,
            };
            hotViewportGripRef.current = { viewportId: selVp.id, gripIndex: gi };
            scheduleCanvasRender();
            return;
          }
        }
      }
    }

    // Check if clicking an Object Grip on currently selected entities (enabled in ALL workspace modes)
    const spaceEnts = getSpaceEntities(currentDoc);
    const gripHitPx = Math.max(8, currentDoc.settings.gripSize ?? 8);
    if (currentDoc.settings.showGrips !== false && selectedIds.size > 0 && selectedIds.size <= 35) {
      for (const ent of spaceEnts) {
        if (!selectedIds.has(ent.id) || isLayerLocked(ent.layerId)) continue;
        const grips = getEntityGrips(ent);
        for (let gi = 0; gi < grips.length; gi++) {
          const gs = worldToScreen(grips[gi], effCam);
          if (Math.hypot(gs.x - scr.x, gs.y - scr.y) <= gripHitPx) {
            gripDragRef.current = {
              active: true,
              entityId: ent.id,
              gripIndex: gi,
              snapshotDoc: currentDoc,
              originWorld: { ...grips[gi] },
              targetWorld: { ...grips[gi] },
              startScreen: { ...scr },
              clickMode: false,
            };
            hotGripRef.current = { entityId: ent.id, gripIndex: gi };
            appendLog('** STRETCH ** Vertex active — move mouse and click to place (Esc to cancel).', 'info');
            scheduleCanvasRender();
            return;
          }
        }
      }
    }

    // Single-click inside another viewport while in MSPACE switches active viewport (AutoCAD standard)
    if (lay && !lay.isModel && activeViewportIdRef.current && !maximizedViewportIdRef.current) {
      const { height: sheetH } = getPaperSheetSizeMm(lay);
      const paperPt = screenToWorld(scr, cameraRef.current);
      const clickedVp = findViewportAtPaperWorldPoint(paperPt, lay, sheetH);
      if (clickedVp && clickedVp.id !== activeViewportIdRef.current) {
        activeViewportIdRef.current = clickedVp.id;
        setActiveViewportId(clickedVp.id);
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
        scheduleCanvasRender();
        return;
      }
    }

    // Otherwise hit-test entity (with Selection Cycling for overlaps), Paper Viewport border, or start Box/Lasso selection
    const preCycleId = selectionCycleHoverIdRef.current;
    const clickPickPx = computeEffectivePickTolerancePx(currentDoc.settings.pickboxSize, true);
    const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
    const hits = hitTestAllEntities(w, selectable, clickPickPx / effCam.zoom, currentDoc.blocks);
    const shiftHeld = e.shiftKey || e.ctrlKey || e.metaKey;

    // Optional click-and-drag body move: when enabled and left-clicking an already-selected unlocked entity
    // (without holding Shift/Ctrl/Alt), allow dragging its body directly to move the active selection.
    if (
      currentDoc.settings.dragMoveSelected &&
      !shiftHeld &&
      !e.altKey &&
      hits.length > 0 &&
      selectedIdsRef.current.size > 0
    ) {
      const hitSelected = hits.find((h) => selectedIdsRef.current.has(h.id) && !isLayerLocked(h.layerId));
      if (hitSelected) {
        const movableIds = new Set<string>();
        for (const ent of spaceEnts) {
          if (selectedIdsRef.current.has(ent.id) && !isLayerLocked(ent.layerId)) {
            movableIds.add(ent.id);
          }
        }
        if (movableIds.size > 0) {
          bodyDragMoveRef.current = {
            active: true,
            moved: false,
            startScreen: { ...scr },
            startWorld: { ...w },
            snapshotDoc: currentDoc,
            entityIds: movableIds,
            isModelSpace: !inPaperSpace,
            layoutId: lay.id,
          };
          setHoverTooltip(null);
          lastHoverTooltipIdRef.current = null;
          return;
        }
      }
    }

    // If user cycled a pre-click preview with Tab/Shift+Space, honor that exact candidate on left-click.
    const preCycledHit = preCycleId ? hits.find((h) => h.id === preCycleId) : undefined;
    if (preCycledHit && !(e.ctrlKey || e.metaKey)) {
      selectionCycleHoverIdRef.current = null;
      lastPickClickRef.current = {
        screenX: e.clientX,
        screenY: e.clientY,
        timestamp: Date.now(),
        cycleIndex: Math.max(0, hits.findIndex((h) => h.id === preCycledHit.id)),
        hitIdsKey: hits.map((h) => h.id).join(','),
      };
      selectEntityViaPick(preCycledHit.id, shiftHeld, false);
      return;
    }

    const outcome = resolveClickSelectionCandidate({
      hits,
      screenX: e.clientX,
      screenY: e.clientY,
      nowMs: Date.now(),
      selectionCyclingEnabled: currentDoc.settings.selectionCycling !== false,
      explicitPopupRequested: (e.ctrlKey || e.metaKey) && e.shiftKey,
      lastClick: lastPickClickRef.current,
    });
    lastPickClickRef.current = outcome.nextLastClick;
    if (outcome.kind === 'cycle_menu') {
      setSelectionCycleMenu({
        screenX: e.clientX,
        screenY: e.clientY,
        hits,
        additive: shiftHeld,
        inCmdSelect: false,
      });
      scheduleCanvasRender();
    } else if (outcome.kind === 'pick') {
      if (outcome.cycled && hits.length > 1) {
        const prevHit = hits[(outcome.nextLastClick.cycleIndex - 1 + hits.length) % hits.length];
        const next = new Set(selectedIdsRef.current);
        next.delete(prevHit.id);
        selectedIdsRef.current = next;
        setSelectedIds(next);
        appendLog(`Selection cycled (${outcome.nextLastClick.cycleIndex + 1}/${hits.length}): ${outcome.entity.type.toUpperCase()}.`, 'info');
      }
      selectEntityViaPick(outcome.entity.id, shiftHeld && !outcome.cycled, false);
    } else if (inPaperSpace) {
      const { height: sheetH } = getPaperSheetSizeMm(lay);
      const hitVp = hitTestPaperViewportBorder(w, lay, sheetH, 10 / cameraRef.current.zoom);
      if (hitVp) {
        selectedViewportIdRef.current = hitVp.id;
        setSelectedViewportId(hitVp.id);
        if (!shiftHeld && !multiSelectMode) {
          selectedIdsRef.current = new Set();
          setSelectedIds(new Set());
        }
        scheduleCanvasRender();
      } else {
        startBoxOrLasso();
      }
    } else {
      startBoxOrLasso();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    shiftKeyPressedRef.current = e.shiftKey;
    const scr = getCanvasPoint(e.clientX, e.clientY);

    if (panStateRef.current.active) {
      const dx = scr.x - panStateRef.current.lastX;
      const dy = scr.y - panStateRef.current.lastY;
      panStateRef.current.lastX = scr.x;
      panStateRef.current.lastY = scr.y;
      const currentDoc = docRef.current;
      const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      const vpId = lay && !lay.isModel ? activeViewportIdRef.current : null;
      const vp = vpId ? lay.viewports.find((v) => v.id === vpId) : null;
      if (vp && !vp.locked) {
        const effZoom = Math.max(1e-6, vp.modelScale * cameraRef.current.zoom);
        docRef.current = {
          ...currentDoc,
          layouts: currentDoc.layouts.map((l) =>
            l.id === lay.id
              ? {
                  ...l,
                  viewports: l.viewports.map((item) =>
                    item.id === vp.id
                      ? {
                          ...item,
                          modelCenter: {
                            x: item.modelCenter.x - dx / effZoom,
                            y: item.modelCenter.y + dy / effZoom,
                          },
                        }
                      : item
                  ),
                }
              : l
          ),
        };
      } else {
        cameraRef.current = {
          ...cameraRef.current,
          panX: cameraRef.current.panX + dx,
          panY: cameraRef.current.panY + dy,
        };
      }
      scheduleCanvasRender();
      scheduleCameraStateSync();
      return;
    }

    if (selectionBoxRef.current) {
      const cmdSel = activeCommandRef.current;
      const effSubtract = Boolean(cmdSel && isSelectionPhase(cmdSel) && cmdSel.selectRemoveMode ? !e.altKey : e.altKey);
      selectionBoxRef.current = { ...selectionBoxRef.current, currentScreen: scr, subtract: effSubtract };
    } else if (selectionLassoRef.current) {
      const lasso = selectionLassoRef.current;
      const lastPt = lasso.pointsScreen[lasso.pointsScreen.length - 1] || lasso.startScreen;
      let nextPts = lasso.pointsScreen;
      if (Math.hypot(scr.x - lastPt.x, scr.y - lastPt.y) >= 6) {
        nextPts = [...lasso.pointsScreen, scr];
      }
      const nextCrossing =
        lasso.pointsScreen.length <= 2
          ? scr.x < lasso.startScreen.x
          : lasso.isCrossing;
      const cmdSel = activeCommandRef.current;
      const effSubtract = Boolean(cmdSel && isSelectionPhase(cmdSel) && cmdSel.selectRemoveMode ? !e.altKey : e.altKey);
      selectionLassoRef.current = {
        ...lasso,
        pointsScreen: nextPts,
        isCrossing: nextCrossing,
        subtract: effSubtract,
      };
    }

    const { w, snap, effCam } = updatePointerAndSnap(scr);
    const currentDoc = docRef.current;

    if (viewportGripDragRef.current?.active) {
      const { viewportId, gripIndex } = viewportGripDragRef.current;
      const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      if (lay && !lay.isModel) {
        const { height: sheetH } = getPaperSheetSizeMm(lay);
        const paperPt = screenToWorld(scr, cameraRef.current);
        viewportGripDragRef.current.targetWorld = paperPt;
        docRef.current = {
          ...currentDoc,
          layouts: currentDoc.layouts.map((l) =>
            l.id === lay.id
              ? {
                  ...l,
                  viewports: l.viewports.map((vp) =>
                    vp.id === viewportId ? updatePaperViewportGrip(vp, gripIndex, paperPt, sheetH) : vp
                  ),
                }
              : l
          ),
        };
        scheduleCanvasRender();
      }
      return;
    }

    if (gripDragRef.current?.active) {
      const targetPt = snap ? snap.point : w;
      const { entityId, gripIndex } = gripDragRef.current;
      gripDragRef.current.targetWorld = targetPt;
      const activeLay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
      if (!activeLay || activeLay.isModel || activeViewportIdRef.current) {
        docRef.current = {
          ...currentDoc,
          entities: syncAssociativeDimensions(
            currentDoc.entities.map((ent) => (ent.id === entityId ? updateEntityGrip(ent, gripIndex, targetPt) : ent))
          ),
        };
      } else {
        docRef.current = {
          ...currentDoc,
          layouts: currentDoc.layouts.map((l) =>
            l.id === activeLay.id
              ? {
                  ...l,
                  paperEntities: syncAssociativeDimensions(
                    (l.paperEntities || []).map((ent) =>
                      ent.id === entityId ? updateEntityGrip(ent, gripIndex, targetPt) : ent
                    )
                  ),
                }
              : l
          ),
        };
      }
      scheduleCanvasRender();
      return;
    }

    if (bodyDragMoveRef.current?.active) {
      const drag = bodyDragMoveRef.current;
      const movedPx = Math.hypot(scr.x - drag.startScreen.x, scr.y - drag.startScreen.y);
      if (drag.moved || movedPx >= 5) {
        drag.moved = true;
        const delta = { x: w.x - drag.startWorld.x, y: w.y - drag.startWorld.y };
        const baseDoc = drag.snapshotDoc;
        if (drag.isModelSpace) {
          docRef.current = {
            ...baseDoc,
            entities: syncAssociativeDimensions(
              baseDoc.entities.map((ent) => (drag.entityIds.has(ent.id) ? translateEntity(ent, delta) : ent))
            ),
          };
        } else {
          docRef.current = {
            ...baseDoc,
            layouts: baseDoc.layouts.map((l) =>
              l.id === drag.layoutId
                ? {
                    ...l,
                    paperEntities: syncAssociativeDimensions(
                      (l.paperEntities || []).map((ent) =>
                        drag.entityIds.has(ent.id) ? translateEntity(ent, delta) : ent
                      )
                    ),
                  }
                : l
            ),
          };
        }
        scheduleCanvasRender();
        return;
      }
    }

    // Highlight hovered grip handle when idle so user gets instant AutoCAD hot-grip feedback in ALL workspace modes
    let gripHoverChanged = false;
    const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];
    const inPaperSpace = Boolean(lay && !lay.isModel && !activeViewportIdRef.current);
    if (!activeCommand && !selectionBoxRef.current && inPaperSpace && selectedViewportIdRef.current) {
      let foundVpGrip: { viewportId: string; gripIndex: number } | null = null;
      const selVp = lay.viewports.find((v) => v.id === selectedViewportIdRef.current);
      if (selVp) {
        const { height: sheetH } = getPaperSheetSizeMm(lay);
        const vpGrips = getPaperViewportGrips(selVp, sheetH);
        for (let gi = 0; gi < vpGrips.length; gi++) {
          const gs = worldToScreen(vpGrips[gi], cameraRef.current);
          if (Math.hypot(gs.x - scr.x, gs.y - scr.y) <= 10) {
            foundVpGrip = { viewportId: selVp.id, gripIndex: gi };
            break;
          }
        }
      }
      if (
        (foundVpGrip?.viewportId ?? null) !== (hotViewportGripRef.current?.viewportId ?? null) ||
        (foundVpGrip?.gripIndex ?? -1) !== (hotViewportGripRef.current?.gripIndex ?? -1)
      ) {
        hotViewportGripRef.current = foundVpGrip;
        gripHoverChanged = true;
      }
    } else if (hotViewportGripRef.current) {
      hotViewportGripRef.current = null;
      gripHoverChanged = true;
    }

    if (!activeCommand && !selectionBoxRef.current && currentDoc.settings.showGrips !== false && selectedIds.size > 0 && selectedIds.size <= 35) {
      let foundGrip: { entityId: string; gripIndex: number } | null = null;
      const spaceEnts = getSpaceEntities(currentDoc);
      const gripHoverPx = Math.max(8, currentDoc.settings.gripSize ?? 8);
      for (const ent of spaceEnts) {
        if (!selectedIds.has(ent.id) || isLayerLocked(ent.layerId)) continue;
        const grips = getEntityGrips(ent);
        for (let gi = 0; gi < grips.length; gi++) {
          const gs = worldToScreen(grips[gi], effCam);
          if (Math.hypot(gs.x - scr.x, gs.y - scr.y) <= gripHoverPx) {
            foundGrip = { entityId: ent.id, gripIndex: gi };
            break;
          }
        }
        if (foundGrip) break;
      }
      if (
        (foundGrip?.entityId ?? null) !== (hotGripRef.current?.entityId ?? null) ||
        (foundGrip?.gripIndex ?? -1) !== (hotGripRef.current?.gripIndex ?? -1)
      ) {
        hotGripRef.current = foundGrip;
        gripHoverChanged = true;
      }
    } else if (hotGripRef.current && !selectionBoxRef.current) {
      hotGripRef.current = null;
      gripHoverChanged = true;
    }

    if (gripHoverChanged) {
      scheduleCanvasRender();
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (Date.now() - lastTouchEndAtRef.current < 500) return;
    if (panStateRef.current.active) {
      panStateRef.current.active = false;
      isPanningRef.current = false;
      setIsPanning(false);
      setCamera({ ...cameraRef.current });
      setDoc(docRef.current);
      scheduleCanvasRender();
      return;
    }

    if (viewportGripDragRef.current?.active) {
      const activeDrag = viewportGripDragRef.current;
      const curScr = getCanvasPoint(e.clientX, e.clientY);
      const movedPx = Math.hypot(curScr.x - activeDrag.startScreen.x, curScr.y - activeDrag.startScreen.y);
      if (activeDrag.clickMode) {
        return;
      }
      if (movedPx < 6) {
        activeDrag.clickMode = true;
        scheduleCanvasRender();
        return;
      }
      const snapDoc = activeDrag.snapshotDoc;
      viewportGripDragRef.current = null;
      hotViewportGripRef.current = null;
      setDoc(docRef.current);
      const undoLimit = snapDoc.entities.length > 100000 ? 3 : snapDoc.entities.length > 25000 ? 8 : MAX_UNDO;
      setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapDoc]);
      setRedoStack([]);
      setIsDirty(true);
      scheduleCanvasRender();
      return;
    }

    if (gripDragRef.current?.active) {
      const activeDrag = gripDragRef.current;
      const curScr = getCanvasPoint(e.clientX, e.clientY);
      const movedPx = Math.hypot(curScr.x - activeDrag.startScreen.x, curScr.y - activeDrag.startScreen.y);
      if (activeDrag.clickMode) {
        return;
      }
      if (movedPx < 6) {
        // Manual click-and-release: keep vertex movable until user clicks destination
        activeDrag.clickMode = true;
        scheduleCanvasRender();
        return;
      }
      const snapDoc = activeDrag.snapshotDoc;
      const finalPt = activeDrag.targetWorld;
      gripDragRef.current = null;
      hotGripRef.current = null;
      setDoc(docRef.current);
      const undoLimit = snapDoc.entities.length > 100000 ? 3 : snapDoc.entities.length > 25000 ? 8 : MAX_UNDO;
      setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapDoc]);
      setRedoStack([]);
      setIsDirty(true);
      appendLog(
        `** STRETCH ** Vertex placed at (${finalPt.x.toFixed(3)}, ${finalPt.y.toFixed(3)}).`,
        'command'
      );
      scheduleCanvasRender();
      return;
    }

    if (bodyDragMoveRef.current?.active) {
      const drag = bodyDragMoveRef.current;
      bodyDragMoveRef.current = null;
      if (drag.moved) {
        const snapDoc = drag.snapshotDoc;
        setDoc(docRef.current);
        const undoLimit = snapDoc.entities.length > 100000 ? 3 : snapDoc.entities.length > 25000 ? 8 : MAX_UNDO;
        setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapDoc]);
        setRedoStack([]);
        setIsDirty(true);
        appendLog(`** MOVE ** Dragged ${drag.entityIds.size} object(s).`, 'command');
        scheduleCanvasRender();
      }
      return;
    }

    if (selectionBoxIgnoreNextMouseUpRef.current) {
      selectionBoxIgnoreNextMouseUpRef.current = false;
      return;
    }

    if (selectionLassoRef.current) {
      const lasso = selectionLassoRef.current;
      const tail = lasso.pointsScreen[lasso.pointsScreen.length - 1] || lasso.startScreen;
      const movedPx = Math.hypot(tail.x - lasso.startScreen.x, tail.y - lasso.startScreen.y);
      const inCmdSel = isSelectionPhase(activeCommand);
      const keepExisting = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode || inCmdSel;
      const effSubtract = Boolean(inCmdSel && activeCommand?.selectRemoveMode ? !e.altKey : e.altKey);
      if (lasso.pointsScreen.length >= 3 && movedPx >= 10) {
        applyLassoSelectionRange(lasso.pointsScreen, lasso.isCrossing, keepExisting, effSubtract);
      } else if (!inCmdSel && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
        if (selectedViewportIdRef.current) {
          selectedViewportIdRef.current = null;
          setSelectedViewportId(null);
        }
      }
      selectionLassoRef.current = null;
      selectionBoxDraggingRef.current = false;
      setIsTwoClickBoxSelecting(false);
      scheduleCanvasRender();
      return;
    }

    if (selectionBoxRef.current) {
      const box = selectionBoxRef.current;
      const movedPx = Math.hypot(
        box.currentScreen.x - box.startScreen.x,
        box.currentScreen.y - box.startScreen.y
      );
      const pickDrag: PickDragMode = docRef.current.settings.pickDrag ?? 2;
      const inCmdSel = isSelectionPhase(activeCommand);
      const keepExisting = e.shiftKey || e.ctrlKey || e.metaKey || multiSelectMode || inCmdSel;
      const effSubtract = Boolean(inCmdSel && activeCommand?.selectRemoveMode ? !e.altKey : e.altKey);

      const emptyAction = resolveEmptyReleaseAction({
        pickDrag,
        isDragging: selectionBoxDraggingRef.current,
        movedPx,
        hasSelection: selectedIdsRef.current.size > 0 || Boolean(selectedViewportIdRef.current),
        inCmdSelect: inCmdSel,
        hasModifier: e.shiftKey || e.ctrlKey || e.metaKey || e.altKey,
      });

      if (emptyAction === 'box') {
        applyBoxSelectionRange(box.startScreen, box.currentScreen, keepExisting, effSubtract, box.forceCrossing);
        selectionBoxRef.current = null;
        selectionBoxDraggingRef.current = false;
        setIsTwoClickBoxSelecting(false);
        scheduleCanvasRender();
      } else if (emptyAction === 'clear') {
        selectedIdsRef.current = new Set();
        setSelectedIds(new Set());
        if (selectedViewportIdRef.current) {
          selectedViewportIdRef.current = null;
          setSelectedViewportId(null);
        }
        lastPickClickRef.current = null;
        selectionBoxRef.current = null;
        selectionBoxDraggingRef.current = false;
        setIsTwoClickBoxSelecting(false);
        scheduleCanvasRender();
      } else {
        selectionBoxDraggingRef.current = false;
      }
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeCommand) return;
    if (selectionBoxRef.current) {
      selectionBoxRef.current = null;
      selectionBoxDraggingRef.current = false;
      selectionBoxIgnoreNextMouseUpRef.current = false;
      setIsTwoClickBoxSelecting(false);
      scheduleCanvasRender();
    }
    const scr = getCanvasPoint(e.clientX, e.clientY);
    const currentDoc = docRef.current;
    const lay = currentDoc.layouts.find((l) => l.id === currentDoc.activeLayoutId) || currentDoc.layouts[0];

    if (lay && !lay.isModel) {
      const { height: sheetH } = getPaperSheetSizeMm(lay);
      const paperWorld = screenToWorld(scr, cameraRef.current);
      const hitVp = findViewportAtPaperWorldPoint(paperWorld, lay, sheetH);
      if (!activeViewportIdRef.current) {
        if (hitVp) {
          activeViewportIdRef.current = hitVp.id;
          selectedViewportIdRef.current = null;
          setActiveViewportId(hitVp.id);
          setSelectedViewportId(null);
          setSelectedIds(new Set());
          appendLog(
            `MSPACE: Entered viewport "${hitVp.name || 'Viewport'}" (double-click outside border to return to Paper Space).`,
            'info'
          );
          return;
        }
      } else {
        const activeVp = lay.viewports.find((v) => v.id === activeViewportIdRef.current);
        if (!hitVp || !activeVp || hitVp.id !== activeVp.id) {
          if (hitVp && hitVp.id !== activeVp?.id) {
            activeViewportIdRef.current = hitVp.id;
            setActiveViewportId(hitVp.id);
            setSelectedIds(new Set());
            appendLog(`MSPACE: Switched to viewport "${hitVp.name || 'Viewport'}".`, 'info');
            return;
          }
          activeViewportIdRef.current = null;
          setActiveViewportId(null);
          setSelectedIds(new Set());
          appendLog('PSPACE: Returned to Paper Space.', 'info');
          return;
        }
      }
    }

    const effCam = getEffectiveCamera(currentDoc, cameraRef.current, activeViewportIdRef.current);
    const w = screenToWorld(scr, effCam);
    const hit = hitTestEntities(w, visibleEntities, 16 / effCam.zoom, currentDoc.blocks);
    if (
      hit &&
      (hit.type === 'text' ||
        hit.type === 'mtext' ||
        hit.type === 'attdef' ||
        hit.type === 'leader' ||
        hit.type === 'dimension')
    ) {
      setSelectedIds(new Set([hit.id]));
      openEditTextForEntity(hit);
    } else if (hit?.type === 'hatch') {
      setSelectedIds(new Set([hit.id]));
      openSystemModal('hatchedit', { entityId: hit.id });
    } else if (hit?.type === 'table') {
      setSelectedIds(new Set([hit.id]));
      openSystemModal('tableedit', { entityId: hit.id });
    } else if (hit?.type === 'blockref') {
      setSelectedIds(new Set([hit.id]));
      const blkDef = currentDoc.blocks[hit.blockName];
      if ((blkDef?.attributes && blkDef.attributes.length > 0) || (hit.attributes && Object.keys(hit.attributes).length > 0)) {
        openSystemModal('eattedit', { entityId: hit.id });
      } else {
        openSystemModal('bedit', { blockName: hit.blockName });
      }
    } else if (hit) {
      setSelectedIds(new Set([hit.id]));
      selectedIdsRef.current = new Set([hit.id]);
      setRightTab('properties');
      const layerName = currentDoc.layers.find((l) => l.id === hit.layerId)?.name || hit.layerId;
      appendLog(`Inspecting ${hit.type.toUpperCase()} on layer "${layerName}".`, 'info');
      scheduleCanvasRender();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    cancelCameraAnimation(false);
    stopAnipath();
    const scr = getCanvasPoint(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.14 : 0.87;
    if (docRef.current.entities.length > 3500) {
      if (!isWheelZoomingRef.current) {
        isWheelZoomingRef.current = true;
        setIsWheelZooming(true);
      }
      if (wheelThrottleTimerRef.current !== null) {
        window.clearTimeout(wheelThrottleTimerRef.current);
      }
      wheelThrottleTimerRef.current = window.setTimeout(() => {
        wheelThrottleTimerRef.current = null;
        isWheelZoomingRef.current = false;
        setIsWheelZooming(false);
        scheduleCanvasRender();
      }, 150);
    }
    zoomByFactor(factor, scr);
  };

  // Multi-touch support (Pinch-to-Zoom, Two-Finger Pan, 1-inch Offset Touch Aiming, Box Select, Long-Press Menu)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    setContextMenu(null);
    setLayoutContextMenu(null);
    if (e.touches.length >= 2) {
      cancelCameraAnimation(false);
      stopAnipath();
      if (touchStateRef.current.longPressTimer) {
        window.clearTimeout(touchStateRef.current.longPressTimer);
        touchStateRef.current.longPressTimer = null;
      }
      selectionBoxRef.current = null;
      touchAnchorScreenRef.current = null;
      touchStateRef.current.wasMultiTouch = true;
      touchStateRef.current.boxActive = false;
      const p1 = getCanvasPoint(e.touches[0].clientX, e.touches[0].clientY);
      const p2 = getCanvasPoint(e.touches[1].clientX, e.touches[1].clientY);
      touchStateRef.current.pinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      touchStateRef.current.lastMid = midpoint(p1, p2);
      scheduleCanvasRender();
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const scr = getCanvasPoint(touch.clientX, touch.clientY);
      const targetScr = getTouchCursorPoint(scr);
      const enableBox = Boolean(
        !gripDragRef.current?.active &&
          !viewportGripDragRef.current?.active &&
          (touchBoxSelectMode ||
            (!activeCommand && !touchCrosshairMode) ||
            (isSelectionPhase(activeCommand) && !touchCrosshairMode))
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

      touchAnchorScreenRef.current = touchCrosshairMode ? scr : null;
      updatePointerAndSnap(targetScr, 22);

      if (!enableBox) {
        touchStateRef.current.longPressTimer = window.setTimeout(() => {
          if (!touchStateRef.current.moved && !touchStateRef.current.wasMultiTouch) {
            touchStateRef.current.longPressTriggered = true;
            touchAnchorScreenRef.current = null;
            scheduleCanvasRender();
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
      selectionBoxRef.current = null;
      touchAnchorScreenRef.current = null;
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
        const cam = cameraRef.current;
        const newZoom = Math.max(1e-9, Math.min(10000, cam.zoom * factor));
        const ratio = newZoom / cam.zoom;
        cameraRef.current = {
          zoom: newZoom,
          panX: mid.x - (mid.x - cam.panX) * ratio + dx,
          panY: mid.y - (mid.y - cam.panY) * ratio + dy,
        };
        scheduleCanvasRender();
        scheduleCameraStateSync();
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
      touchAnchorScreenRef.current = touchCrosshairMode ? scr : null;
      const { w: touchW, snap: touchSnap } = updatePointerAndSnap(targetScr, 22);

      if (gripDragRef.current?.active) {
        const targetPt = touchSnap ? touchSnap.point : touchW;
        const { entityId, gripIndex } = gripDragRef.current;
        gripDragRef.current.targetWorld = targetPt;
        const curDoc = docRef.current;
        const activeLay = curDoc.layouts.find((l) => l.id === curDoc.activeLayoutId) || curDoc.layouts[0];
        if (!activeLay || activeLay.isModel || activeViewportIdRef.current) {
          docRef.current = {
            ...curDoc,
            entities: syncAssociativeDimensions(
              curDoc.entities.map((ent) => (ent.id === entityId ? updateEntityGrip(ent, gripIndex, targetPt) : ent))
            ),
          };
        } else {
          docRef.current = {
            ...curDoc,
            layouts: curDoc.layouts.map((l) =>
              l.id === activeLay.id
                ? {
                    ...l,
                    paperEntities: syncAssociativeDimensions(
                      (l.paperEntities || []).map((ent) =>
                        ent.id === entityId ? updateEntityGrip(ent, gripIndex, targetPt) : ent
                      )
                    ),
                  }
                : l
            ),
          };
        }
        scheduleCanvasRender();
        return;
      }

      if (touchStateRef.current.boxActive && start && dragDist > 8) {
        const boxStart = touchCrosshairMode ? getTouchCursorPoint(start) : start;
        selectionBoxRef.current = { startScreen: boxStart, currentScreen: targetScr };
        scheduleCanvasRender();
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
    touchAnchorScreenRef.current = null;

    if (touchStateRef.current.wasMultiTouch || touchStateRef.current.longPressTriggered) {
      touchStateRef.current.wasMultiTouch = false;
      touchStateRef.current.longPressTriggered = false;
      touchStateRef.current.boxActive = false;
      selectionBoxRef.current = null;
      scheduleCanvasRender();
      return;
    }

    const box = selectionBoxRef.current;
    if (box) {
      const movedPx = Math.hypot(
        box.currentScreen.x - box.startScreen.x,
        box.currentScreen.y - box.startScreen.y
      );
      if (movedPx >= 8) {
        const keepExisting = multiSelectMode || isSelectionPhase(activeCommand);
        applyBoxSelectionRange(box.startScreen, box.currentScreen, keepExisting);
        selectionBoxRef.current = null;
        setTouchBoxSelectMode(false);
        touchStateRef.current.boxActive = false;
        scheduleCanvasRender();
        return;
      }
      selectionBoxRef.current = null;
    }

    const touch = e.changedTouches[0];
    if (!touch) {
      scheduleCanvasRender();
      return;
    }
    const scr = getCanvasPoint(touch.clientX, touch.clientY);
    const canPick = touchCrosshairMode || !touchStateRef.current.moved;
    if (!canPick) {
      touchStateRef.current.boxActive = false;
      scheduleCanvasRender();
      return;
    }

    const targetScr = getTouchCursorPoint(scr);
    const { w, snap, effCam } = updatePointerAndSnap(targetScr, 22);
    const pt = snap ? snap.point : w;

    if (activeCommand && isSelectionPhase(activeCommand)) {
      const hit = hitTestEntities(w, visibleEntities, 22 / effCam.zoom, docRef.current.blocks);
      if (hit) {
        selectEntityViaPick(hit.id, false, true);
      }
    } else if (activeCommand) {
      handleCommandPoint(pt, snap, 22, w);
    } else if (gripDragRef.current?.active) {
      const { entityId, gripIndex, snapshotDoc } = gripDragRef.current;
      const curDoc = docRef.current;
      const activeLay = curDoc.layouts.find((l) => l.id === curDoc.activeLayoutId) || curDoc.layouts[0];
      const nextDoc: DrawingDocument =
        !activeLay || activeLay.isModel || activeViewportIdRef.current
          ? {
              ...curDoc,
              entities: syncAssociativeDimensions(
                curDoc.entities.map((ent) => (ent.id === entityId ? updateEntityGrip(ent, gripIndex, pt) : ent))
              ),
            }
          : {
              ...curDoc,
              layouts: curDoc.layouts.map((l) =>
                l.id === activeLay.id
                  ? {
                      ...l,
                      paperEntities: syncAssociativeDimensions(
                        (l.paperEntities || []).map((ent) =>
                          ent.id === entityId ? updateEntityGrip(ent, gripIndex, pt) : ent
                        )
                      ),
                    }
                  : l
              ),
            };
      docRef.current = nextDoc;
      gripDragRef.current = null;
      hotGripRef.current = null;
      setDoc(nextDoc);
      const undoLimit = snapshotDoc.entities.length > 100000 ? 3 : snapshotDoc.entities.length > 25000 ? 8 : MAX_UNDO;
      setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapshotDoc]);
      setRedoStack([]);
      setIsDirty(true);
      appendLog(`** STRETCH ** Vertex placed at (${pt.x.toFixed(3)}, ${pt.y.toFixed(3)}).`, 'command');
    } else {
      const curDoc = docRef.current;
      const spaceEnts = getSpaceEntities(curDoc);
      let pickedGrip = false;
      if (curDoc.settings.showGrips !== false && selectedIdsRef.current.size > 0 && selectedIdsRef.current.size <= 35) {
        for (const ent of spaceEnts) {
          if (!selectedIdsRef.current.has(ent.id) || isLayerLocked(ent.layerId)) continue;
          const grips = getEntityGrips(ent);
          for (let gi = 0; gi < grips.length; gi++) {
            const gs = worldToScreen(grips[gi], effCam);
            if (Math.hypot(gs.x - targetScr.x, gs.y - targetScr.y) <= 20) {
              gripDragRef.current = {
                active: true,
                entityId: ent.id,
                gripIndex: gi,
                snapshotDoc: curDoc,
                originWorld: { ...grips[gi] },
                targetWorld: { ...grips[gi] },
                startScreen: { ...targetScr },
                clickMode: true,
              };
              hotGripRef.current = { entityId: ent.id, gripIndex: gi };
              appendLog('** STRETCH ** Vertex active — tap destination to place.', 'info');
              pickedGrip = true;
              break;
            }
          }
          if (pickedGrip) break;
        }
      }
      if (!pickedGrip) {
        const hit = hitTestEntities(w, visibleEntities, 22 / effCam.zoom, curDoc.blocks);
        if (hit) {
          selectEntityViaPick(hit.id, false, false);
        } else if (!multiSelectMode) {
          selectedIdsRef.current = new Set();
          setSelectedIds(new Set());
        }
      }
    }
    setTouchBoxSelectMode(false);
    touchStateRef.current.boxActive = false;
    scheduleCanvasRender();
  };

  const applyImportedDocument = useCallback(
    (loaded: DrawingDocument, initialTarget: FileSaveTarget | null = null) => {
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
        setIsolatedHiddenIds(new Set());
        setActiveCommand(null);
        setSearchHighlightWorld(null);
        setIsDirty(false);
        bindTabFileTarget(activeTabIdRef.current, initialTarget);
      } else {
        const newTabId = createId('tab');
        const newTab: DrawingTab = {
          id: newTabId,
          doc: loaded,
          undoStack: [],
          redoStack: [],
          isDirty: false,
          camera: { panX: 400, panY: 300, zoom: 0.1 },
          selectedIds: [],
          diskFilePath: initialTarget?.kind === 'electron' ? initialTarget.filePath : undefined,
          diskFileFormat: initialTarget?.kind === 'electron' ? initialTarget.format : undefined,
        };
        setTabs((prev) => [...snapshotCurrentTabIntoTabs(prev), newTab]);
        restoreTabState(newTab);
        bindTabFileTarget(newTabId, initialTarget);
      }
      setFindBarOpen(false);
      window.setTimeout(() => zoomExtents(loaded), 35);
    },
    [bindTabFileTarget, restoreTabState, snapshotCurrentTabIntoTabs, zoomExtents]
  );

  const importFileObject = useCallback(
    async (file: File, initialTarget: FileSaveTarget | null = null) => {
      const lower = file.name.toLowerCase();
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setImportingLabel(`Loading "${file.name}"...`);
      setImportingDetail(file.size >= 1024 * 512 ? `${sizeMb} MB` : null);
      setImportingPercent(null);
      const handleDwgProgress = (p: DwgImportProgress) => {
        setImportingLabel(p.label);
        setImportingDetail(p.detail || null);
        setImportingPercent(p.percent ?? null);
      };
      // Yield a paint frame so the loading banner displays smoothly before heavy parsing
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
          const textProbe = new TextDecoder('utf-8').decode(new Uint8Array(buf, 0, Math.min(256, buf.byteLength))).trimStart();
          if (lower.endsWith('.dwg') && textProbe.startsWith('{')) {
            const loaded = parseNativeDocument(await file.text());
            const preserved: DrawingDocument = {
              ...loaded,
              metadata: { ...loaded.metadata, filename: file.name },
            };
            applyImportedDocument(preserved, initialTarget);
            appendLog(`Opened "${file.name}" (${preserved.entities.length} entities).`, 'info');
            return;
          }
          if (lower.endsWith('.dwg') && /^0\s*\r?\n\s*SECTION\b/i.test(textProbe)) {
            const text = await file.text();
            const dxfRep = (await parseDxfAsync(text, file.name)).report;
            if (dxfRep.document) {
              const preserved: DrawingDocument = {
                ...dxfRep.document,
                metadata: { ...dxfRep.document.metadata, filename: file.name },
              };
              applyImportedDocument(preserved, initialTarget);
              appendLog(
                `Opened DWG "${file.name}" (${dxfRep.importedEntities} entities, ${dxfRep.importedLayers} layers).`,
                'info'
              );
              return;
            }
          }
          appendLog(`Parsing AutoCAD binary "${file.name}" via LibreDWG worker...`, 'command');
          const report = await importFromDwgAsync(buf, file.name, handleDwgProgress);
          if (report.document) {
            applyImportedDocument(report.document, initialTarget);
            appendLog(
              `Imported DWG "${file.name}" (${report.dwgVersion || 'DWG'}): ${report.importedEntities.toLocaleString()} entities, ${report.importedLayers} layers, ${report.importedBlocks} blocks.`,
              'info'
            );
            if (report.importedEntities === 0) {
              const zeroMsg = `"${file.name}" contains 0 renderable 2D entities in Model/Paper Space.`;
              appendLog(
                `Warning: ${zeroMsg} (may contain unsupported 3D solids or external XREFs).`,
                'error'
              );
              showSaveToast(zeroMsg, 'error');
            }
            const guard = assessBigFileGuardrails(buf.byteLength, report.importedEntities);
            if (guard.isLargeFile) {
              appendLog(
                `Large DWG guardrails active: ${guard.reasons.join(' ')} WASM worker memory reclaimed; Fast Viewer mode recommended.`,
                'info'
              );
              showSaveToast(
                `Large DWG (${(buf.byteLength / (1024 * 1024)).toFixed(1)} MB) loaded — WASM heap reclaimed.`,
                'success'
              );
            }
            if (report.warnings.length > 0) {
              appendLog(report.warnings.join(' '), 'error');
            }
          } else {
            const noDocMsg = `Failed to open "${file.name}": no drawing data was returned.`;
            appendLog(noDocMsg, 'error');
            showSaveToast(noDocMsg, 'error');
          }
          return;
        }

        if (lower.endsWith('.dxf') || lower.endsWith('.dwt') || lower.endsWith('.dws')) {
          let report: (DxfConversionReport & { dwgVersion?: string }) | null = null;
          if (isBinaryDxf(buf)) {
            appendLog(`Parsing Binary DXF "${file.name}" via LibreDWG worker...`, 'command');
            report = await importDxfViaLibreDwgAsync(buf, file.name, handleDwgProgress);
          } else {
            const text = new TextDecoder('utf-8').decode(buf);
            if (text.trimStart().startsWith('{')) {
              const loaded = parseNativeDocument(text);
              applyImportedDocument(loaded, initialTarget);
              appendLog(`Opened "${file.name}" (${loaded.entities.length} entities).`, 'info');
              return;
            }
            const parsedDxf = await parseDxfAsync(text, file.name);
            report = parsedDxf.report;
            if (report.importedEntities === 0 && text.trim().length > 0 && lower.endsWith('.dxf')) {
              try {
                const fallback = await importDxfViaLibreDwgAsync(text, file.name, handleDwgProgress);
                if (fallback.importedEntities > 0) report = fallback;
              } catch {
                // Keep primary ASCII DXF report
              }
            }
          }
          if (report?.document) {
            applyImportedDocument(report.document, initialTarget);
            appendLog(
              `Imported "${file.name}": ${report.importedEntities.toLocaleString()} entities, ${report.importedLayers} layers, ${report.importedBlocks} blocks.`,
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
            applyImportedDocument(report.document, null);
            appendLog(
              `Imported SVG "${file.name}": ${report.importedEntities} vector entities, ${report.importedLayers} layer(s).`,
              'info'
            );
          }
          return;
        }

        const hasPdfMagic =
          headerBytes.length >= 4 &&
          headerBytes[0] === 0x25 && // '%'
          headerBytes[1] === 0x50 && // 'P'
          headerBytes[2] === 0x44 && // 'D'
          headerBytes[3] === 0x46;   // 'F'

        if (lower.endsWith('.pdf') || hasPdfMagic) {
          appendLog(`Importing vector paths from PDF "${file.name}"...`, 'command');
          const report = await importFromPdf(buf, file.name);
          if (report.document) {
            applyImportedDocument(report.document, null);
            appendLog(
              `Imported PDF "${file.name}": ${report.importedEntities} editable vector entities, ${report.importedLayers} layer(s).`,
              'info'
            );
            if (report.warnings.length > 0) {
              appendLog(report.warnings.join(' '), 'error');
            }
          }
          return;
        }

        if (lower.endsWith('.cmd') || isCmdBinaryBuffer(buf)) {
          const parsedCmd = await parseCmdAnyAsync(buf, file.name);
          applyImportedDocument(parsedCmd.document, initialTarget);
          appendLog(
            `Opened CAD MASTER drawing "${file.name}" (${parsedCmd.document.entities.length} entities, v${parsedCmd.envelope.version}${parsedCmd.wasCompressed ? ', compressed CMDZ' : ''}).`,
            'info'
          );
          if (!parsedCmd.checksumValid) {
            appendLog(
              `Warning: "${file.name}" checksum mismatch — file may have been modified outside CAD MASTER.`,
              'error'
            );
          }
          return;
        }
        const text = await file.text();
        if (isCmdFormatPayload(text)) {
          const parsedCmd = parseCmdDocument(text, file.name);
          applyImportedDocument(parsedCmd.document, initialTarget);
          appendLog(
            `Opened CAD MASTER drawing "${file.name}" (${parsedCmd.document.entities.length} entities, v${parsedCmd.envelope.version}).`,
            'info'
          );
          if (!parsedCmd.checksumValid) {
            appendLog(
              `Warning: "${file.name}" checksum mismatch — file may have been modified outside CAD MASTER.`,
              'error'
            );
          }
          return;
        }
        const loaded = parseNativeDocument(text);
        applyImportedDocument(loaded, initialTarget);
        appendLog(`Opened "${file.name}" (${loaded.entities.length} entities).`, 'info');
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        appendLog(`Failed to open "${file.name}": ${msg}`, 'error');
        showSaveToast(`Failed to open "${file.name}": ${msg}`, 'error');
      } finally {
        setImportingLabel(null);
        setImportingDetail(null);
        setImportingPercent(null);
      }
    },
    [appendLog, applyImportedDocument, showSaveToast]
  );
  importFileObjectRef.current = importFileObject;

  const importFileAsBlock = useCallback(
    async (file: File) => {
      const lower = file.name.toLowerCase();
      setImportingLabel(`Importing "${file.name}" as block...`);
      setImportingDetail(null);
      setImportingPercent(null);
      const handleDwgProgress = (p: DwgImportProgress) => {
        setImportingLabel(p.label);
        setImportingDetail(p.detail || null);
        setImportingPercent(p.percent ?? null);
      };
      await new Promise<void>((resolve) => window.setTimeout(resolve, 16));
      try {
        const buf = await file.arrayBuffer();
        const headerBytes = new Uint8Array(buf, 0, Math.min(6, buf.byteLength));
        const hasDwgMagic =
          headerBytes.length >= 4 &&
          headerBytes[0] === 0x41 &&
          headerBytes[1] === 0x43 &&
          headerBytes[2] === 0x31 &&
          headerBytes[3] === 0x30;
        let importedDoc: DrawingDocument | null = null;
        const textProbe = new TextDecoder('utf-8').decode(new Uint8Array(buf, 0, Math.min(256, buf.byteLength))).trimStart();

        if (lower.endsWith('.dwg') || hasDwgMagic) {
          if (lower.endsWith('.dwg') && textProbe.startsWith('{')) {
            importedDoc = parseNativeDocument(await file.text());
          } else if (lower.endsWith('.dwg') && /^0\s*\r?\n\s*SECTION\b/i.test(textProbe)) {
            importedDoc = (await parseDxfAsync(await file.text(), file.name)).report.document || null;
          } else {
            importedDoc = (await importFromDwgAsync(buf, file.name, handleDwgProgress)).document || null;
          }
        } else if (lower.endsWith('.dxf') || lower.endsWith('.dwt') || lower.endsWith('.dws')) {
          if (isBinaryDxf(buf)) {
            importedDoc = (await importDxfViaLibreDwgAsync(buf, file.name, handleDwgProgress)).document || null;
          } else {
            const text = await file.text();
            importedDoc = text.trimStart().startsWith('{')
              ? parseNativeDocument(text)
              : (await parseDxfAsync(text, file.name)).report.document || null;
          }
        } else if (lower.endsWith('.svg')) {
          importedDoc = importFromSvg(await file.text(), file.name).document || null;
        } else if (lower.endsWith('.pdf')) {
          importedDoc = (await importFromPdf(buf, file.name)).document || null;
        } else {
          importedDoc = parseNativeDocument(await file.text());
        }

        if (!importedDoc || importedDoc.entities.length === 0) {
          showSaveToast(`No insertable entities found in "${file.name}".`, 'error');
          return;
        }

        const bbox = getDocumentBBox(importedDoc.entities, importedDoc.blocks);
        const basePoint = bbox
          ? { x: bbox.minX, y: bbox.minY }
          : { x: 0, y: 0 };
        const rawName = (file.name.replace(/\.[^.]+$/, '') || 'IMPORTED_BLOCK').replace(/[^a-zA-Z0-9_-]+/g, '_');
        let blkName = rawName;
        let suffix = 2;
        while (docRef.current.blocks[blkName]) {
          blkName = `${rawName}_${suffix++}`;
        }

        const clonedEnts: CadEntity[] = importedDoc.entities.map((e) => ({
          ...e,
          id: createId(e.type),
        }));
        updateDocument(
          (prev) => {
            const existingLayerIds = new Set(prev.layers.map((l) => l.id));
            const mergedLayers = [...prev.layers];
            for (const l of importedDoc!.layers) {
              if (!existingLayerIds.has(l.id)) {
                existingLayerIds.add(l.id);
                mergedLayers.push(l);
              }
            }
            const impUnit = importedDoc!.settings.units;
            const impAutoFactor = computeBlockInsertUnitFactor(
              { name: blkName, unit: impUnit, unitSystem: unitNameToBlockSystem(impUnit), insunits: UNIT_DEFINITIONS[impUnit]?.insunits ?? 0 },
              prev.settings.units
            );
            void impAutoFactor;
            return {
              ...prev,
              layers: mergedLayers,
              blocks: {
                ...prev.blocks,
                ...importedDoc!.blocks,
                [blkName]: {
                  name: blkName,
                  category: 'General',
                  unitSystem: unitNameToBlockSystem(impUnit),
                  unit: impUnit,
                  insunits: UNIT_DEFINITIONS[impUnit]?.insunits ?? 0,
                  basePoint,
                  description: `Imported from ${file.name}`,
                  entities: clonedEnts,
                },
              },
            };
          },
          true
        );

        const impBlkUnit = importedDoc.settings.units;
        const impScale = computeBlockInsertUnitFactor(
          { name: blkName, unit: impBlkUnit, unitSystem: unitNameToBlockSystem(impBlkUnit) },
          docRef.current.settings.units
        );
        setLastCommandId('INSERT');
        setActiveCommand({
          id: 'INSERT',
          step: 0,
          points: [],
          refs: [],
          selectedIdsAtStart: [],
          numericParam: impScale,
          numericParam2: 0,
          textParam: blkName,
          targetEntityIds: [],
        });
        showSaveToast(`Loaded "${blkName}" (${clonedEnts.length} obj). Click on canvas to place block.`, 'success');
        appendLog(`INSERT BLOCK "${blkName}": Click insertion point on drawing canvas.`, 'command');
      } catch (err) {
        appendLog(`Failed to import block from "${file.name}": ${(err as Error).message}`, 'error');
        showSaveToast(`Block import failed: ${(err as Error).message}`, 'error');
      } finally {
        setImportingLabel(null);
      }
    },
    [appendLog, showSaveToast, updateDocument]
  );
  importFileAsBlockRef.current = importFileAsBlock;

  const triggerInsertFileDialog = useCallback(() => {
    pendingFileOpenModeRef.current = 'insert_block';
    if (canUseNativeFilePicker('open')) {
      void (async () => {
        const picked = await openLocalFileWithPicker();
        if (picked.status === 'opened') {
          pendingFileOpenModeRef.current = 'open';
          await importFileAsBlockRef.current?.(picked.file);
        } else if (picked.status === 'fallback_input') {
          fileInputRef.current?.click();
        }
      })();
    } else {
      fileInputRef.current?.click();
    }
  }, []);

  // File Open / Export handlers
  const handleInsertAssetFile = useCallback(
    async (
      file: File,
      kind: 'dwgattach' | 'dwfattach' | 'dgnattach' | 'pdfattach' | 'imageattach' | '3dsin' | 'acisin' | 'dxbin' | 'wmfin'
    ) => {
      const lower = file.name.toLowerCase();
      const curDoc = docRef.current;
      const cw = canvasRef.current?.clientWidth || 1000;
      const ch = canvasRef.current?.clientHeight || 700;
      const centerWorld = screenToWorld({ x: cw / 2, y: ch / 2 }, cameraRef.current);
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'Reference';

      try {
        if (kind === 'imageattach' || /\.(png|jpe?g|webp|bmp|gif)$/i.test(lower)) {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => reject(new Error('Could not read raster image file.'));
            reader.readAsDataURL(file);
          });
          const dims = await new Promise<{ w: number; h: number }>((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 700 });
            img.onerror = () => resolve({ w: 1000, h: 700 });
            img.src = dataUrl;
          });
          const targetW = 2400;
          const targetH = Math.max(100, Math.round((targetW * dims.h) / Math.max(1, dims.w)));
          const xref: ExternalReference = {
            id: createId('xref'),
            name: baseName,
            fileName: file.name,
            refKind: 'image',
            type: 'attach',
            status: 'loaded',
            position: { x: Math.round(centerWorld.x - targetW / 2), y: Math.round(centerWorld.y - targetH / 2) },
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            fade: 0,
            imageDataUrl: dataUrl,
            imageWidth: targetW,
            imageHeight: targetH,
            entities: [],
            attachedAt: new Date().toISOString(),
          };
          updateDocument((prev) => ({ ...prev, xrefs: [...(prev.xrefs || []), xref] }), true);
          showSaveToast(`Attached raster image "${file.name}" (${dims.w}×${dims.h}px).`, 'success');
          appendLog(`IMAGEATTACH: Attached "${file.name}" at (${xref.position.x}, ${xref.position.y}).`, 'info');
          scheduleCanvasRender();
          return;
        }

        if (kind === 'dwgattach' || kind === 'dwfattach' || kind === 'dgnattach' || kind === 'pdfattach') {
          const buf = await file.arrayBuffer();
          let importedDoc: DrawingDocument | null = null;
          let refKind: ExternalReference['refKind'] =
            kind === 'pdfattach' ? 'pdf' : kind === 'dwfattach' ? 'dwf' : kind === 'dgnattach' ? 'dgn' : 'dwg';

          if (lower.endsWith('.dwg')) {
            refKind = 'dwg';
            importedDoc = (await importFromDwgAsync(buf, file.name)).document || null;
          } else if (lower.endsWith('.dxf') || lower.endsWith('.dwt') || lower.endsWith('.dws')) {
            importedDoc = (await parseDxfAsync(await file.text(), file.name)).report.document || null;
          } else if (lower.endsWith('.svg')) {
            importedDoc = importFromSvg(await file.text(), file.name).document || null;
          } else if (lower.endsWith('.pdf') || kind === 'pdfattach') {
            refKind = 'pdf';
            importedDoc = (await importFromPdf(buf, file.name)).document || null;
            if (!importedDoc || importedDoc.entities.length === 0) {
              importedDoc = {
                ...curDoc,
                entities: buildUnderlayFrameEntities('PDF', file.name, 2970, 2100, curDoc.activeLayerId),
                blocks: {},
              };
            }
          } else if (kind === 'dwfattach' || lower.endsWith('.dwf') || lower.endsWith('.dwfx')) {
            refKind = 'dwf';
            const text = new TextDecoder('utf-8').decode(buf);
            importedDoc = /^0\s*\r?\n\s*SECTION\b/i.test(text)
              ? (await parseDxfAsync(text, file.name)).report.document || null
              : null;
            if (!importedDoc || importedDoc.entities.length === 0) {
              importedDoc = {
                ...curDoc,
                entities: buildUnderlayFrameEntities('DWF', file.name, 2970, 2100, curDoc.activeLayerId),
                blocks: {},
              };
            }
          } else if (kind === 'dgnattach' || lower.endsWith('.dgn')) {
            refKind = 'dgn';
            const text = new TextDecoder('utf-8').decode(buf);
            importedDoc = /^0\s*\r?\n\s*SECTION\b/i.test(text)
              ? (await parseDxfAsync(text, file.name)).report.document || null
              : null;
            if (!importedDoc || importedDoc.entities.length === 0) {
              importedDoc = {
                ...curDoc,
                entities: buildUnderlayFrameEntities('DGN', file.name, 2970, 2100, curDoc.activeLayerId),
                blocks: {},
              };
            }
          } else {
            importedDoc = parseNativeDocument(new TextDecoder('utf-8').decode(buf));
          }

          if (!importedDoc || importedDoc.entities.length === 0) {
            showSaveToast(`No attachable reference entities found in "${file.name}".`, 'error');
            return;
          }

          const xref: ExternalReference = {
            id: createId('xref'),
            name: baseName,
            fileName: file.name,
            refKind,
            type: 'attach',
            status: 'loaded',
            position: { x: 0, y: 0 },
            scaleX: 1,
            scaleY: 1,
            rotation: 0,
            fade: refKind === 'pdf' ? 20 : 45,
            entities: importedDoc.entities,
            blocks: importedDoc.blocks,
            attachedAt: new Date().toISOString(),
          };
          updateDocument((prev) => ({ ...prev, xrefs: [...(prev.xrefs || []), xref] }), true);
          showSaveToast(
            `Attached ${(refKind || 'dwg').toUpperCase()} reference "${file.name}" (${importedDoc.entities.length} objects).`,
            'success'
          );
          appendLog(
            `${kind.toUpperCase()}: Attached "${file.name}" (${importedDoc.entities.length} objects).`,
            'info'
          );
          scheduleCanvasRender();
          return;
        }

        if (kind === '3dsin') {
          const buf = await file.arrayBuffer();
          const res = parseMeshFileToSolidAndEntities(buf, file.name, curDoc.activeLayerId);
          if (!res.solid) {
            showSaveToast(`Could not extract 3D mesh geometry from "${file.name}".`, 'error');
            return;
          }
          const createdSolid = res.solid;
          updateDocument(
            (prev) => ({
              ...prev,
              solids3d: [...(prev.solids3d || []), createdSolid],
              entities: [...prev.entities, ...res.entities],
            }),
            true
          );
          setSelectedSolidIds(new Set([createdSolid.id]));
          showSaveToast(`Imported 3D mesh "${file.name}" (${res.triangleCount} triangles).`, 'success');
          appendLog(`3DSIN: Imported "${file.name}" with ${res.triangleCount} triangles.`, 'info');
          scheduleCanvasRender();
          return;
        }

        if (kind === 'acisin') {
          const text = await file.text();
          const res = parseAcisSatToSolidsAndEntities(text, file.name, curDoc.activeLayerId);
          if (res.solids.length === 0 && res.entities.length === 0) {
            showSaveToast(`No ACIS solid bodies found in "${file.name}".`, 'error');
            return;
          }
          updateDocument(
            (prev) => ({
              ...prev,
              solids3d: [...(prev.solids3d || []), ...res.solids],
              entities: [...prev.entities, ...res.entities],
            }),
            true
          );
          if (res.solids[0]) setSelectedSolidIds(new Set(res.solids.map((s) => s.id)));
          showSaveToast(`Imported ACIS file "${file.name}" (${res.solids.length} solid(s)).`, 'success');
          appendLog(`ACISIN: Imported ${res.solids.length} solid body/bodies from "${file.name}".`, 'info');
          scheduleCanvasRender();
          return;
        }

        if (kind === 'dxbin') {
          const buf = await file.arrayBuffer();
          let entities: CadEntity[] = [];
          if (lower.endsWith('.dwg')) {
            entities = (await importFromDwgAsync(buf, file.name)).document?.entities || [];
          } else if (lower.endsWith('.dxf')) {
            entities = (await parseDxfAsync(new TextDecoder('utf-8').decode(buf), file.name)).report.document?.entities || [];
          } else {
            entities = parseDxbToEntities(buf, curDoc.activeLayerId).entities;
          }
          if (entities.length === 0) {
            showSaveToast(`No DXB entities parsed from "${file.name}".`, 'error');
            return;
          }
          updateSpaceEntities((prev) => [...prev, ...entities], true);
          setSelectedIds(new Set(entities.map((e) => e.id)));
          showSaveToast(`Imported DXB "${file.name}" (${entities.length} objects).`, 'success');
          appendLog(`DXBIN: Imported ${entities.length} objects from "${file.name}".`, 'info');
          scheduleCanvasRender();
          return;
        }

        if (kind === 'wmfin') {
          const buf = await file.arrayBuffer();
          const entities = lower.endsWith('.svg')
            ? importFromSvg(new TextDecoder('utf-8').decode(buf), file.name).document?.entities || []
            : parseWmfToEntities(buf, curDoc.activeLayerId).entities;
          if (entities.length === 0) {
            showSaveToast(`No vector records found in "${file.name}".`, 'error');
            return;
          }
          updateSpaceEntities((prev) => [...prev, ...entities], true);
          setSelectedIds(new Set(entities.map((e) => e.id)));
          showSaveToast(`Imported Windows Metafile "${file.name}" (${entities.length} entities).`, 'success');
          appendLog(`WMFIN: Imported ${entities.length} vector entities from "${file.name}".`, 'info');
          scheduleCanvasRender();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Import failed.';
        showSaveToast(msg, 'error');
        appendLog(`${kind.toUpperCase()} failed: ${msg}`, 'error');
      }
    },
    [appendLog, scheduleCanvasRender, showSaveToast, updateDocument, updateSpaceEntities]
  );

  const triggerInsertAssetPicker = useCallback(
    (
      kind: 'dwgattach' | 'dwfattach' | 'dgnattach' | 'pdfattach' | 'imageattach' | '3dsin' | 'acisin' | 'dxbin' | 'wmfin'
    ) => {
      insertAssetModeRef.current = kind;
      const acceptMap: Record<typeof kind, string> = {
        dwgattach: '.dwg,.cmd,.dxf,.dwt,.dws,.svg,.cadmaster,.json',
        dwfattach: '.dwf,.dwfx,.dxf,.dwg',
        dgnattach: '.dgn,.dxf,.dwg',
        pdfattach: '.pdf',
        imageattach: '.png,.jpg,.jpeg,.webp,.bmp,.gif,image/*',
        '3dsin': '.3ds,.obj,.stl',
        acisin: '.sat,.sab,.txt',
        dxbin: '.dxb,.dxf,.dwg',
        wmfin: '.wmf,.emf,.svg',
      };
      if (insertAssetInputRef.current) {
        insertAssetInputRef.current.accept = acceptMap[kind];
        insertAssetInputRef.current.click();
      }
    },
    []
  );
  triggerInsertAssetPickerRef.current = triggerInsertAssetPicker;

  const handleOpenNativeOsFilePicker = useCallback(() => {
    pendingFileOpenModeRef.current = 'open';
    if (canUseNativeFilePicker('open')) {
      void (async () => {
        const picked = await openLocalFileWithPicker();
        if (picked.status === 'opened') {
          await importFileObjectRef.current?.(picked.file, picked.target);
        } else if (picked.status === 'fallback_input') {
          fileInputRef.current?.click();
        }
      })();
    } else {
      fileInputRef.current?.click();
    }
  }, []);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const mode = pendingFileOpenModeRef.current;
    pendingFileOpenModeRef.current = 'open';
    if (!file) return;
    if (mode === 'insert_block') {
      await importFileAsBlock(file);
    } else {
      await importFileObject(file, null);
    }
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
      const msg = err instanceof Error ? err.message : String(err);
      appendLog(`DWG conversion failed: ${msg}`, 'error');
      showSaveToast(`DWG conversion failed: ${msg}`, 'error');
    }
    e.target.value = '';
  };

  const handleExportDxf = () => startCommand('DXFOUT');
  const handleExportNativeDwg = useCallback(async () => {
    try {
      const { report: dxfRes } = await exportDxfAsync(doc);
      if (!dxfRes.dxfText) {
        appendLog('Could not serialize drawing to DXF for DWG conversion.', 'error');
        return;
      }
      const res = await exportDxfViaServerToDwg(dxfRes.dxfText, doc.metadata.filename || 'drawing');
      if (res.ok && res.blob && res.filename) {
        const url = URL.createObjectURL(res.blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.filename;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        showSaveToast(`Exported binary DWG "${res.filename}" (${res.engine || 'server'}).`, 'success');
        appendLog(`Exported native binary DWG "${res.filename}".`, 'info');
      } else {
        showSaveToast(res.error || 'Native DWG export unavailable; use Export DXF.', 'error');
        appendLog(res.error || 'Server binary DWG export unavailable (HTTP 501). Use Export DXF.', 'info');
      }
    } catch (err) {
      appendLog(`Native DWG export failed: ${(err as Error).message}`, 'error');
    }
  }, [doc, appendLog, showSaveToast]);
  const handleExportSvg = () => startCommand('SVGOUT');
  const handleExportPng = () => startCommand('PNGOUT');

  const loadTemplate = (key: 'dwg' | 'building' | 'blank' | 'fps_in' | 'fps_ft' | 'flange' | 'railway') => {
    if (key === 'dwg') {
      createNewDwgTab();
      return;
    }
    const next =
      key === 'building'
        ? createBuildingPlanDocument()
        : key === 'fps_in'
          ? createBlankImperialDocument('Drawing_FPS_Arch.cadmaster', 'in')
          : key === 'fps_ft'
            ? createBlankImperialDocument('Drawing_FPS_Civil.cadmaster', 'ft')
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
        const nextCam: ViewportCamera = {
          zoom,
          panX: rect.width / 2 - match.worldPos.x * zoom,
          panY: rect.height / 2 + match.worldPos.y * zoom,
        };
        animateCameraTo(nextCam, { durationMs: 220 });
      }
      searchPingUntilRef.current =
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) + 1800;
      setSearchHighlightWorld(match.worldPos);
      setSelectedIds(new Set([match.entityId]));
    },
    [animateCameraTo, findMatches]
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

  const activeStudioWorkspace: StudioWorkspaceId = !isModelSpace
    ? 'sheets'
    : studioRailWorkspaceActive
      ? 'rail'
      : workspacePreset === 'world3d' || workspaceSystem.activeWorkspaceId === 'world3d'
        ? 'corridor'
        : moduleMode === '3d'
          ? 'modeling'
          : 'drafting';

  const handleChangeStudioWorkspace = useCallback(
    (ws: StudioWorkspaceId) => {
      if (ws === 'sheets') {
        setStudioRailWorkspaceActive(false);
        const firstPaper = doc.layouts.find((l) => !l.isModel);
        if (firstPaper) {
          switchLayout(firstPaper.id);
        } else {
          createNewPaperLayout();
        }
        return;
      }
      if (!isModelSpace) {
        const modelLay = doc.layouts.find((l) => l.isModel);
        if (modelLay) switchLayout(modelLay.id);
      }
      if (ws === 'drafting') {
        setStudioRailWorkspaceActive(false);
        applyWorkspaceProfileById('drafting');
        changeModuleMode('2d');
      } else if (ws === 'modeling') {
        setStudioRailWorkspaceActive(false);
        applyWorkspaceProfileById('3d_modeling');
        changeModuleMode('3d');
      } else if (ws === 'corridor') {
        setStudioRailWorkspaceActive(false);
        applyWorkspaceProfileById('world3d');
        changeModuleMode('2d');
        setView3dPresetRequest((prev) => ({ preset: 'top', seq: (prev?.seq || 0) + 1 }));
      } else if (ws === 'rail') {
        setStudioRailWorkspaceActive(true);
        applyWorkspaceProfileById('world3d');
        changeModuleMode('2d');
        setStudioDockLayout((prev) =>
          updateDockItem(prev, 'panel_actions', { visible: true, collapsed: false })
        );
        setView3dPresetRequest((prev) => ({ preset: 'top', seq: (prev?.seq || 0) + 1 }));
      }
    },
    [applyWorkspaceProfileById, changeModuleMode, createNewPaperLayout, doc.layouts, isModelSpace, switchLayout]
  );

  const handleToggleStudioDockItem = useCallback((id: StudioDockItemId) => {
    setStudioDockLayout((prev) => toggleDockItemVisibility(prev, id));
  }, []);

  const handleApplyStudioPreset = useCallback((preset: StudioLayoutPresetId) => {
    setStudioDockLayout(createDefaultDockLayout(preset));
  }, []);

  const handleResetStudioDockLayout = useCallback(() => {
    setStudioDockLayout(createDefaultDockLayout('default'));
  }, []);

  const handleFitFloatingToScreen = useCallback(() => {
    if (typeof window === 'undefined') return;
    setStudioDockLayout((prev) => {
      const { layout, adjustedCount } = clampDockLayoutToViewport(
        prev,
        window.innerWidth,
        window.innerHeight
      );
      return adjustedCount > 0 ? layout : prev;
    });
  }, []);

  const handleArrangeFloatingWindows = useCallback(() => {
    if (typeof window === 'undefined') return;
    setStudioDockLayout((prev) => {
      const { layout, arrangedCount } = arrangeFloatingItemsOnScreen(
        prev,
        window.innerWidth,
        window.innerHeight
      );
      return arrangedCount > 0 ? layout : prev;
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timer: number | null = null;
    const onResizeClamp = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setStudioDockLayout((prev) => {
          const { layout, adjustedCount } = clampDockLayoutToViewport(
            prev,
            window.innerWidth,
            window.innerHeight
          );
          return adjustedCount > 0 ? layout : prev;
        });
      }, 150);
    };
    window.addEventListener('resize', onResizeClamp);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('resize', onResizeClamp);
    };
  }, []);

  const handleStartStudioDockDrag = useCallback(
    (
      itemId: StudioDockItemId,
      e: React.PointerEvent,
      options?: { dragMode?: 'item' | 'tab' | 'group'; groupItemIds?: StudioDockItemId[] }
    ) => {
      const currentLayout = studioDockLayoutRef.current;
      if (currentLayout.locked) return;
      e.preventDefault();
      e.stopPropagation();

      const meta = STUDIO_DOCK_META_MAP[itemId];
      const isToolbar = meta.kind === 'toolbar';
      const startItem = currentLayout.items[itemId];
      const dragMode = options?.dragMode || 'item';
      const groupItemIds =
        options?.groupItemIds && options.groupItemIds.length > 1
          ? options.groupItemIds
          : undefined;
      const getViewportRect = () => ({
        left: 0,
        top: 0,
        right: window.innerWidth,
        bottom: window.innerHeight,
        width: window.innerWidth,
        height: window.innerHeight,
      });
      const wsRect = isToolbar
        ? getViewportRect()
        : workspaceRef.current?.getBoundingClientRect() || getViewportRect();

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const isAlreadyFloat = startItem.dock === 'float';
      const isMovingWholeFloat = isAlreadyFloat && dragMode !== 'tab';
      const grabOffsetX = isMovingWholeFloat ? e.clientX - wsRect.left - startItem.floatX : 48;
      const grabOffsetY = isMovingWholeFloat ? e.clientY - wsRect.top - startItem.floatY : 14;
      const dragDeadzone = isMovingWholeFloat && isToolbar ? 2 : 6;
      let moved = false;
      let cancelled = false;
      let lastTarget: StudioDockZone = startItem.dock;
      let lastInsertIndex: number | undefined = undefined;
      let lastTabDrop: ActiveDockDragState['targetTabDrop'] = null;
      const prevSelect = document.body.style.userSelect;
      const prevCursor = document.body.style.cursor;

      const detectToolbarLaneUnderPointer = (
        clientX: number,
        clientY: number
      ): StudioDockZone | null => {
        if (!isToolbar) return null;
        const laneZones: Array<'top' | 'bottom' | 'left' | 'right'> = [
          'top',
          'bottom',
          'left',
          'right',
        ];
        for (const z of laneZones) {
          if (!meta.allowedDocks.includes(z)) continue;
          const el = document.querySelector<HTMLElement>(`[data-dock-lane="${z}"]`);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) continue;
          const padX = z === 'left' || z === 'right' ? 16 : 6;
          const padY = z === 'top' || z === 'bottom' ? 14 : 6;
          if (
            clientX >= r.left - padX &&
            clientX <= r.right + padX &&
            clientY >= r.top - padY &&
            clientY <= r.bottom + padY
          ) {
            return z;
          }
        }
        return null;
      };

      const computeInsertIndex = (
        zone: StudioDockZone,
        clientX: number,
        clientY: number
      ): number | undefined => {
        if (zone === 'float') return undefined;
        const excludeSet = new Set(
          dragMode === 'tab' ? [itemId] : groupItemIds || [itemId]
        );
        const nodes = Array.from(
          document.querySelectorAll<HTMLElement>(`[data-dock-zone="${zone}"][data-dock-item-id]`)
        ).filter((el) => {
          const id = el.getAttribute('data-dock-item-id') as StudioDockItemId | null;
          if (!id || excludeSet.has(id)) return false;
          // Keep toolbar ordering independent from panel ordering so the glowing drop line matches the drop slot
          return isStudioToolbarId(id) === isToolbar;
        });
        if (nodes.length === 0) return 0;

        const isVertical = zone === 'left' || zone === 'right';
        const sorted = nodes
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .sort((a, b) => (isVertical ? a.r.top - b.r.top : a.r.left - b.r.left));

        for (let i = 0; i < sorted.length; i++) {
          const r = sorted[i].r;
          const mid = isVertical ? r.top + r.height / 2 : r.left + r.width / 2;
          const pos = isVertical ? clientY : clientX;
          if (pos < mid) return i;
        }
        return sorted.length;
      };

      const computeTabDropTarget = (
        clientX: number,
        clientY: number,
        rect: { left: number; top: number; width: number; height: number }
      ): ActiveDockDragState['targetTabDrop'] => {
        if (meta.kind === 'toolbar') return null;
        // Let center Docking Compass take priority over panels behind it
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        if (Math.abs(clientX - cx) <= 68 && Math.abs(clientY - cy) <= 68) {
          return null;
        }
        const stack = document.elementsFromPoint(clientX, clientY) as HTMLElement[];
        const dropHeader = stack.find((el) => el.hasAttribute?.('data-tab-drop-target'));
        if (!dropHeader) return null;

        const targetItemId = dropHeader.getAttribute('data-tab-drop-target') as StudioDockItemId | null;
        if (!targetItemId) return null;
        const targetGroupId = dropHeader.getAttribute('data-tab-group-id') || undefined;
        const sameGroup = Boolean(
          dragMode === 'tab' &&
            startItem.tabGroupId &&
            targetGroupId &&
            targetGroupId === startItem.tabGroupId
        );

        // Do not drop a whole group or standalone panel onto itself
        if (!sameGroup) {
          if (targetItemId === itemId) return null;
          if (groupItemIds && groupItemIds.includes(targetItemId)) return null;
          if (targetGroupId && startItem.tabGroupId === targetGroupId && dragMode === 'group') {
            return null;
          }
        }

        const tabNodes = Array.from(
          dropHeader.querySelectorAll<HTMLElement>('[data-panel-tab-id]')
        ).filter((el) => {
          const tid = el.getAttribute('data-panel-tab-id');
          return !(sameGroup && tid === itemId);
        });
        let insertTabIndex = tabNodes.length;
        for (let i = 0; i < tabNodes.length; i++) {
          const r = tabNodes[i].getBoundingClientRect();
          if (clientX < r.left + r.width / 2) {
            insertTabIndex = i;
            break;
          }
        }

        return {
          targetItemId,
          groupId: targetGroupId,
          insertTabIndex,
          isReorder: sameGroup,
        };
      };

      const cleanup = () => {
        document.body.style.userSelect = prevSelect;
        document.body.style.cursor = prevCursor;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', onKeyDown);
        setStudioDockDrag(null);
      };

      const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          cancelled = true;
          if (isMovingWholeFloat) {
            setStudioDockLayout((prev) =>
              dragMode === 'group' && groupItemIds
                ? updateGroupBounds(prev, groupItemIds, {
                    floatX: startItem.floatX,
                    floatY: startItem.floatY,
                  })
                : updateDockItem(prev, itemId, {
                    floatX: startItem.floatX,
                    floatY: startItem.floatY,
                  })
            );
          }
          cleanup();
        }
      };

      const onMove = (ev: PointerEvent) => {
        if (cancelled) return;
        const dist = Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY);
        if (!moved && dist < dragDeadzone) return;
        if (!moved) {
          moved = true;
          document.body.style.userSelect = 'none';
          document.body.style.cursor = 'grabbing';
        }

        const rect = isToolbar
          ? getViewportRect()
          : workspaceRef.current?.getBoundingClientRect() || wsRect;
        const tabDrop = computeTabDropTarget(ev.clientX, ev.clientY, rect);
        const directLane = tabDrop ? null : detectToolbarLaneUnderPointer(ev.clientX, ev.clientY);
        const targetDock = tabDrop
          ? studioDockLayoutRef.current.items[tabDrop.targetItemId].dock
          : directLane ?? detectDockZoneFromPointer(ev.clientX, ev.clientY, rect, meta.allowedDocks);
        const insertIndex = tabDrop
          ? undefined
          : computeInsertIndex(targetDock, ev.clientX, ev.clientY);
        lastTarget = targetDock;
        lastInsertIndex = insertIndex;
        lastTabDrop = tabDrop;

        setStudioDockDrag({
          itemId,
          title:
            dragMode === 'group' && groupItemIds
              ? `${meta.shortTitle} Group`
              : meta.title,
          targetDock,
          pointerX: ev.clientX,
          pointerY: ev.clientY,
          insertIndex,
          isFromDocked: !isAlreadyFloat,
          dragMode,
          groupItemIds,
          targetTabDrop: tabDrop,
        });

        // Floating toolbars follow the cursor instantly across the entire screen even when hovering dock lanes
        if (isMovingWholeFloat && !tabDrop && (isToolbar || targetDock === 'float')) {
          const clamped = clampFloatingBounds(
            ev.clientX - rect.left - grabOffsetX,
            ev.clientY - rect.top - grabOffsetY,
            startItem.width,
            startItem.collapsed ? 36 : isToolbar ? 56 : startItem.height,
            rect.width,
            rect.height
          );
          setStudioDockLayout((prev) => {
            const nextZ = getMaxZIndex(prev) + 1;
            if (dragMode === 'group' && groupItemIds) {
              return updateGroupBounds(prev, groupItemIds, {
                floatX: clamped.x,
                floatY: clamped.y,
                zIndex: nextZ,
              });
            }
            return updateDockItem(bringItemToFront(prev, itemId), itemId, {
              floatX: clamped.x,
              floatY: clamped.y,
            });
          });
        }
      };

      const onUp = (ev: PointerEvent) => {
        const wasMoved = moved;
        const wasCancelled = cancelled;
        cleanup();
        if (!wasMoved || wasCancelled) return;

        const rect = isToolbar
          ? getViewportRect()
          : workspaceRef.current?.getBoundingClientRect() || wsRect;
        const clamped = clampFloatingBounds(
          ev.clientX - rect.left - grabOffsetX,
          ev.clientY - rect.top - grabOffsetY,
          isToolbar ? Math.min(startItem.width, 280) : startItem.width,
          isToolbar ? 48 : startItem.height,
          rect.width,
          rect.height
        );

        if (lastTabDrop) {
          const drop = lastTabDrop;
          setStudioDockLayout((prev) => {
            if (drop.isReorder && drop.groupId) {
              return reorderTabInGroup(prev, itemId, drop.groupId, drop.insertTabIndex);
            }
            if (dragMode === 'group' && groupItemIds) {
              let next = prev;
              groupItemIds.forEach((gid, idx) => {
                next = groupPanelAsTab(next, gid, drop.targetItemId, drop.insertTabIndex + idx);
              });
              return next;
            }
            return groupPanelAsTab(prev, itemId, drop.targetItemId, drop.insertTabIndex);
          });
          return;
        }

        if (dragMode === 'group' && groupItemIds) {
          setStudioDockLayout((prev) =>
            moveDockGroup(
              prev,
              groupItemIds,
              lastTarget,
              lastTarget === 'float' ? clamped : undefined,
              lastInsertIndex
            )
          );
          return;
        }

        if (dragMode === 'tab') {
          setStudioDockLayout((prev) =>
            detachTabFromGroup(
              prev,
              itemId,
              lastTarget,
              lastTarget === 'float' ? clamped : undefined,
              lastInsertIndex
            )
          );
          return;
        }

        setStudioDockLayout((prev) =>
          moveDockItem(
            prev,
            itemId,
            lastTarget,
            lastTarget === 'float' ? clamped : undefined,
            lastInsertIndex
          )
        );
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('keydown', onKeyDown);
    },
    []
  );

  const handleStartPanelStripDrag = useCallback((e: React.PointerEvent) => {
    const startLayout = studioDockLayoutRef.current;
    if (startLayout.locked) return;
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    const startStrip = getPanelStripState(startLayout);
    const startOrientation = getPanelStripOrientation(startStrip);
    const isAlreadyFloat = startStrip.dock === 'float';
    const stripEl = (e.currentTarget as HTMLElement).closest(
      '[data-panel-icon-strip]'
    ) as HTMLElement | null;
    const stripRect = stripEl?.getBoundingClientRect();
    const stripW = stripRect?.width || (startOrientation === 'horizontal' ? 336 : 44);
    const stripH = stripRect?.height || (startOrientation === 'horizontal' ? 44 : 336);
    const grabOffsetX = stripRect ? Math.max(8, Math.min(stripW - 8, e.clientX - stripRect.left)) : 16;
    const grabOffsetY = stripRect ? Math.max(8, Math.min(stripH - 8, e.clientY - stripRect.top)) : 16;

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const prevSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    const dragDeadzone = isAlreadyFloat ? 2 : 5;
    let moved = false;
    let cancelled = false;
    let lastTarget: StudioPanelStripDockZone = startStrip.dock;

    const getViewportRect = () => ({
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
      width: window.innerWidth,
      height: window.innerHeight,
    });

    const cleanup = () => {
      document.body.style.userSelect = prevSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      setPanelStripDrag(null);
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        cancelled = true;
        if (isAlreadyFloat) {
          setStudioDockLayout((prev) =>
            updatePanelStripState(prev, {
              dock: 'float',
              floatX: startStrip.floatX,
              floatY: startStrip.floatY,
            })
          );
        }
        cleanup();
      }
    };

    const onMove = (ev: PointerEvent) => {
      if (cancelled) return;
      const dist = Math.hypot(ev.clientX - startClientX, ev.clientY - startClientY);
      if (!moved && dist < dragDeadzone) return;
      if (!moved) {
        moved = true;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
      }

      const vpRect = getViewportRect();
      // Panels Strip docks strictly to LEFT or RIGHT (plus floating anywhere over the full screen)
      const detected = detectDockZoneFromPointer(
        ev.clientX,
        ev.clientY,
        vpRect,
        ['left', 'right', 'float']
      );
      const targetDock: StudioPanelStripDockZone =
        detected === 'left' || detected === 'right' ? detected : 'float';
      lastTarget = targetDock;

      setPanelStripDrag({
        targetDock,
        pointerX: ev.clientX,
        pointerY: ev.clientY,
        isFromDocked: !isAlreadyFloat,
      });

      // Move floating strip instantly with cursor anywhere across the full screen
      if (isAlreadyFloat) {
        const clamped = clampPanelStripScreenPos(
          ev.clientX - grabOffsetX,
          ev.clientY - grabOffsetY,
          startOrientation,
          vpRect.width,
          vpRect.height,
          stripW,
          stripH
        );
        setStudioDockLayout((prev) =>
          updatePanelStripState(prev, {
            dock: 'float',
            floatX: clamped.x,
            floatY: clamped.y,
          })
        );
      }
    };

    const onUp = (ev: PointerEvent) => {
      const wasMoved = moved;
      const wasCancelled = cancelled;
      cleanup();
      if (!wasMoved || wasCancelled) return;

      const vpRect = getViewportRect();
      const clamped = clampPanelStripScreenPos(
        ev.clientX - grabOffsetX,
        ev.clientY - grabOffsetY,
        startOrientation,
        vpRect.width,
        vpRect.height,
        stripW,
        stripH
      );

      setStudioDockLayout((prev) => {
        const updated = updatePanelStripState(prev, {
          dock: lastTarget,
          orientation: lastTarget === 'float' ? startOrientation : 'vertical',
          ...(lastTarget === 'float' ? { floatX: clamped.x, floatY: clamped.y } : {}),
        });
        if (lastTarget === 'left' || lastTarget === 'right') {
          return migrateStripPanelsToSide(updated, lastTarget);
        }
        return updated;
      });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
  }, []);

  const handleResizeStudioRail = useCallback((rail: 'left' | 'right' | 'top' | 'bottom', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture?.(e.pointerId);
    const startX = e.clientX;
    const startY = e.clientY;
    const startLayout = studioDockLayoutRef.current;
    const prevSelect = document.body.style.userSelect;
    document.body.style.userSelect = 'none';
    const onMove = (ev: PointerEvent) => {
      let rawPx = 0;
      if (rail === 'left') {
        rawPx = startLayout.leftRailWidth + (ev.clientX - startX);
      } else if (rail === 'right') {
        rawPx = startLayout.rightRailWidth - (ev.clientX - startX);
      } else if (rail === 'top') {
        rawPx = startLayout.topRailHeight + (ev.clientY - startY);
      } else {
        rawPx = startLayout.bottomRailHeight - (ev.clientY - startY);
      }
      const { min, max } = STUDIO_RAIL_LIMITS[rail];
      const clamped = Math.round(Math.max(min, Math.min(max, rawPx)));
      setStudioDockLayout((prev) => setDockRailSize(prev, rail, clamped));
      setSplitterReadout({ x: ev.clientX + 14, y: ev.clientY - 26, label: `${clamped} px` });
    };
    const onUp = () => {
      document.body.style.userSelect = prevSelect;
      setSplitterReadout(null);
      el.releasePointerCapture?.(e.pointerId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, []);

  const handleResizeStudioPair = useCallback(
    (
      firstId: StudioDockItemId,
      secondId: StudioDockItemId,
      orientation: 'vertical' | 'horizontal',
      e: React.PointerEvent
    ) => {
      e.preventDefault();
      e.stopPropagation();
      const splitter = e.currentTarget as HTMLElement;
      const parent = splitter.parentElement;
      if (!parent) return;
      splitter.setPointerCapture?.(e.pointerId);

      const startPos = orientation === 'vertical' ? e.clientY : e.clientX;
      const startLayout = studioDockLayoutRef.current;
      const startFirstW = startLayout.items[firstId].sizeWeight ?? 1;
      const startSecondW = startLayout.items[secondId].sizeWeight ?? 1;
      const pairTotalW = startFirstW + startSecondW;

      const firstEl = splitter.previousElementSibling as HTMLElement | null;
      const secondEl = splitter.nextElementSibling as HTMLElement | null;
      const firstPx =
        firstEl
          ? orientation === 'vertical'
            ? firstEl.getBoundingClientRect().height
            : firstEl.getBoundingClientRect().width
          : 200;
      const secondPx =
        secondEl
          ? orientation === 'vertical'
            ? secondEl.getBoundingClientRect().height
            : secondEl.getBoundingClientRect().width
          : 200;
      const pairTotalPx = Math.max(180, firstPx + secondPx);
      const minPx = orientation === 'vertical' ? 84 : 160;

      const prevSelect = document.body.style.userSelect;
      document.body.style.userSelect = 'none';

      const onMove = (ev: PointerEvent) => {
        const delta = (orientation === 'vertical' ? ev.clientY : ev.clientX) - startPos;
        const clampedFirstPx = Math.max(minPx, Math.min(pairTotalPx - minPx, firstPx + delta));
        const ratio = clampedFirstPx / pairTotalPx;
        const pctA = Math.round(ratio * 100);
        const pctB = 100 - pctA;
        setStudioDockLayout((prev) =>
          resizeDockPairWeights(
            prev,
            firstId,
            secondId,
            pairTotalW * ratio,
            pairTotalW * (1 - ratio)
          )
        );
        setSplitterReadout({
          x: ev.clientX + 14,
          y: ev.clientY - 26,
          label: `${pctA}% / ${pctB}%`,
        });
      };
      const onUp = () => {
        document.body.style.userSelect = prevSelect;
        setSplitterReadout(null);
        splitter.releasePointerCapture?.(e.pointerId);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    []
  );

  const studioDockHandlers: StudioDockHandlers = {
    onStartDrag: (itemId, e, options) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      handleStartStudioDockDrag(itemId, e, options);
    },
    onDockChange: (itemId, dock, groupItemIds) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      const meta = STUDIO_DOCK_META_MAP[itemId];
      const floatPos =
        dock === 'float' && rect
          ? clampFloatingBounds(
              rect.width / 2 - (meta.defaultWidth / 2),
              Math.max(24, rect.height / 3 - 40),
              meta.defaultWidth,
              meta.defaultHeight,
              rect.width,
              rect.height
            )
          : undefined;
      setStudioDockLayout((prev) =>
        groupItemIds && groupItemIds.length > 1
          ? moveDockGroup(prev, groupItemIds, dock, floatPos)
          : moveDockItem(prev, itemId, dock, floatPos)
      );
      setActiveAutoHide((prev) => (prev?.id === itemId ? null : prev));
    },
    onToggleCollapse: (itemId, groupItemIds) =>
      setStudioDockLayout((prev) => {
        const nextCollapsed = !prev.items[itemId].collapsed;
        if (groupItemIds && groupItemIds.length > 1) {
          return updateGroupBounds(prev, groupItemIds, { collapsed: nextCollapsed });
        }
        return updateDockItem(prev, itemId, { collapsed: nextCollapsed });
      }),
    onToggleFloat: (itemId, groupItemIds) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      const meta = STUDIO_DOCK_META_MAP[itemId];
      const floatPos = rect
        ? clampFloatingBounds(
            rect.width / 2 - meta.defaultWidth / 2,
            Math.max(24, rect.height / 3 - 40),
            meta.defaultWidth,
            meta.defaultHeight,
            rect.width,
            rect.height
          )
        : undefined;
      setStudioDockLayout((prev) => {
        if (groupItemIds && groupItemIds.length > 1) {
          const item = prev.items[itemId];
          if (item.dock === 'float') {
            return moveDockGroup(prev, groupItemIds, item.lastDock || 'right');
          }
          return moveDockGroup(prev, groupItemIds, 'float', floatPos);
        }
        return toggleDockFloat(prev, itemId, floatPos);
      });
      setActiveAutoHide((prev) => (prev?.id === itemId ? null : prev));
    },
    onSelectTab: (groupId, tabId) =>
      setStudioDockLayout((prev) => setActiveTabInGroup(prev, groupId, tabId)),
    onDetachTab: (tabId) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      const meta = STUDIO_DOCK_META_MAP[tabId];
      const floatPos = rect
        ? clampFloatingBounds(
            rect.width / 2 - meta.defaultWidth / 2 + 24,
            Math.max(28, rect.height / 3 - 24),
            meta.defaultWidth,
            meta.defaultHeight,
            rect.width,
            rect.height
          )
        : { x: 180, y: 120 };
      setStudioDockLayout((prev) => detachTabFromGroup(prev, tabId, 'float', floatPos));
    },
    onGroupWith: (draggedId, targetId) => {
      setStudioDockLayout((prev) => groupPanelAsTab(prev, draggedId, targetId));
      setActiveAutoHide((prev) => (prev?.id === draggedId ? null : prev));
    },
    onToggleAutoHide: (itemId) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
      const cur = studioDockLayoutRef.current.items[itemId];
      if (cur && RIGHT_STRIP_PANEL_ORDER.includes(itemId)) {
        if (cur.autoHide || cur.dock !== linkedSide) {
          // Condition 3 -> Condition 2: Pin this single panel open on the strip's linked side
          setSelectedRightPanelId(itemId);
          setRightAutoHideMode(false);
          setStudioDockLayout((prev) => activateSingleSidePanel(prev, itemId, linkedSide));
          setActiveAutoHide(null);
        } else {
          // Condition 2 -> Condition 3: Turn Auto-Hide ON; stays open while cursor inside, glides to tab on leave
          setSelectedRightPanelId(itemId);
          setRightAutoHideMode(true);
          setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, itemId));
          setActiveAutoHide({ id: itemId, pinnedOpen: false });
        }
        return;
      }
      setStudioDockLayout((prev) => toggleDockAutoHide(prev, itemId));
      setActiveAutoHide((prev) => (prev?.id === itemId ? null : prev));
    },
    onAutoHideHoverEnter: (id) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      // Condition 1, 2 & 3: In Auto-Hide mode, hovering expands ONLY the currently selected/active panel
      if (RIGHT_STRIP_PANEL_ORDER.includes(id)) {
        if (
          !rightAutoHideModeRef.current ||
          !selectedRightPanelIdRef.current ||
          id !== selectedRightPanelIdRef.current
        ) {
          return;
        }
        const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
        const hasPinnedSide = RIGHT_STRIP_PANEL_ORDER.some((pid) => {
          const st = studioDockLayoutRef.current.items[pid];
          return st && st.visible && st.dock === linkedSide && !st.autoHide;
        });
        if (hasPinnedSide) return;
      }
      setActiveAutoHide((prev) => {
        if (prev?.id === id) return prev;
        if (prev?.pinnedOpen) return prev;
        return { id, pinnedOpen: false };
      });
    },
    onAutoHideHoverLeave: (id) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
      }
      autoHideTimerRef.current = window.setTimeout(() => {
        autoHideTimerRef.current = null;
        setActiveAutoHide((prev) => {
          if (!prev || prev.id !== id || prev.pinnedOpen) return prev;
          const activeEl = document.activeElement;
          const drawerEl = document.querySelector(`[data-autohide-drawer="${id}"]`);
          if (activeEl && drawerEl && drawerEl.contains(activeEl)) {
            return prev;
          }
          return null;
        });
      }, 260);
    },
    onAutoHideClick: (id) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      if (RIGHT_STRIP_PANEL_ORDER.includes(id)) {
        const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
        setSelectedRightPanelId(id);
        setRightAutoHideMode(false);
        setStudioDockLayout((prev) => activateSingleSidePanel(prev, id, linkedSide));
        return;
      }
      setActiveAutoHide((prev) => {
        if (prev?.id === id && prev.pinnedOpen) return null;
        return { id, pinnedOpen: true };
      });
    },
    onAutoHideDismiss: () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
    },
    onRightStripClick: (id) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
      const cur = studioDockLayoutRef.current.items[id];
      const isCurrentlyExpanded = Boolean(
        cur && cur.visible && cur.dock === linkedSide && !cur.autoHide
      );
      if (isCurrentlyExpanded) {
        // Condition 2 -> Condition 1: Deselect active panel back to bare icon strip
        setSelectedRightPanelId(null);
        setRightAutoHideMode(false);
        setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, id));
        return;
      }
      // Condition 1 or 3 (or switching panel) -> Condition 2: Expand strictly this single panel on the strip's linked side
      setSelectedRightPanelId(id);
      setRightAutoHideMode(false);
      setStudioDockLayout((prev) => activateSingleSidePanel(prev, id, linkedSide));
    },
    onRightStripCollapseToggle: () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
      const pinnedId = RIGHT_STRIP_PANEL_ORDER.find((id) => {
        const st = studioDockLayoutRef.current.items[id];
        return st && st.visible && st.dock === linkedSide && !st.autoHide;
      });
      if (pinnedId) {
        // Condition 2 -> Condition 3: Collapse expanded panel smoothly into vertical title tab (Auto-Hide ON)
        setSelectedRightPanelId(pinnedId);
        setRightAutoHideMode(true);
        setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, pinnedId));
        return;
      }
      // Condition 3 -> Condition 2: Expand selected auto-hide panel back out on linked side
      const target = selectedRightPanelIdRef.current ?? 'panel_layers';
      setSelectedRightPanelId(target);
      setRightAutoHideMode(false);
      setStudioDockLayout((prev) => activateSingleSidePanel(prev, target, linkedSide));
    },
    onToggleAutoHideAllRight: () => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
      const pinnedId = RIGHT_STRIP_PANEL_ORDER.find((id) => {
        const st = studioDockLayoutRef.current.items[id];
        return st && st.visible && st.dock === linkedSide && !st.autoHide;
      });
      if (pinnedId) {
        // Condition 2 -> Condition 3: Auto-Hide ON
        setSelectedRightPanelId(pinnedId);
        setRightAutoHideMode(true);
        setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, pinnedId));
        return;
      }
      // Condition 1 or 3 -> Condition 2: Pin open selected panel (or Layers if none selected)
      const target = selectedRightPanelIdRef.current ?? 'panel_layers';
      setSelectedRightPanelId(target);
      setRightAutoHideMode(false);
      setStudioDockLayout((prev) => activateSingleSidePanel(prev, target, linkedSide));
    },
    onClose: (itemId, groupItemIds) => {
      if (RIGHT_STRIP_PANEL_ORDER.includes(itemId)) {
        if (autoHideTimerRef.current !== null) {
          window.clearTimeout(autoHideTimerRef.current);
          autoHideTimerRef.current = null;
        }
        const linkedSide = getPanelStripLinkedSide(getPanelStripState(studioDockLayoutRef.current));
        // Closing a linked strip panel always returns to Condition 1 (bare icon strip, no selection, no tab)
        setActiveAutoHide(null);
        setSelectedRightPanelId(null);
        setRightAutoHideMode(false);
        setStudioDockLayout((prev) => setAllSidePanelsAutoHide(prev, true, linkedSide, itemId));
        return;
      }
      setStudioDockLayout((prev) =>
        closeDockGroup(
          prev,
          groupItemIds && groupItemIds.length > 1 ? groupItemIds : [itemId]
        )
      );
      setActiveAutoHide((prev) => (prev?.id === itemId ? null : prev));
    },
    onFocus: (itemId, groupItemIds) =>
      setStudioDockLayout((prev) => {
        if (groupItemIds && groupItemIds.length > 1) {
          const maxZ = getMaxZIndex(prev);
          return updateGroupBounds(prev, groupItemIds, { zIndex: maxZ + 1 });
        }
        return bringItemToFront(prev, itemId);
      }),
    onResizeFloating: (itemId, width, height, floatX, floatY, groupItemIds) =>
      setStudioDockLayout((prev) => {
        const patch = {
          width,
          height,
          ...(floatX !== undefined ? { floatX } : {}),
          ...(floatY !== undefined ? { floatY } : {}),
        };
        if (groupItemIds && groupItemIds.length > 1) {
          return updateGroupBounds(prev, groupItemIds, patch);
        }
        return updateDockItem(prev, itemId, patch);
      }),
    onResizeRail: handleResizeStudioRail,
    onResetRail: (rail) => {
      const def = createDefaultDockLayout('default');
      setStudioDockLayout((prev) => ({
        ...prev,
        ...(rail === 'left' ? { leftRailWidth: def.leftRailWidth } : {}),
        ...(rail === 'right' ? { rightRailWidth: def.rightRailWidth } : {}),
        ...(rail === 'top' ? { topRailHeight: def.topRailHeight } : {}),
        ...(rail === 'bottom' ? { bottomRailHeight: def.bottomRailHeight } : {}),
      }));
    },
    onNudgeRail: (rail, deltaPx) =>
      setStudioDockLayout((prev) => {
        const current =
          rail === 'left'
            ? prev.leftRailWidth
            : rail === 'right'
              ? prev.rightRailWidth
              : rail === 'top'
                ? prev.topRailHeight
                : prev.bottomRailHeight;
        return setDockRailSize(prev, rail, current + deltaPx);
      }),
    onResizePair: handleResizeStudioPair,
    onResetPair: (firstId, secondId) =>
      setStudioDockLayout((prev) => resizeDockPairWeights(prev, firstId, secondId, 1, 1)),
    onNudgePair: (firstId, secondId, deltaRatio) =>
      setStudioDockLayout((prev) => {
        const w1 = prev.items[firstId].sizeWeight ?? 1;
        const w2 = prev.items[secondId].sizeWeight ?? 1;
        const total = w1 + w2;
        const nextR = Math.max(0.12, Math.min(0.88, w1 / total + deltaRatio));
        return resizeDockPairWeights(prev, firstId, secondId, total * nextR, total * (1 - nextR));
      }),
    onOpenDimensions: () => setStudioDimensionsOpen(true),
    onStartPanelStripDrag: (e) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      handleStartPanelStripDrag(e);
    },
    onPanelStripDockChange: (dock: StudioPanelStripDockZone) => {
      if (autoHideTimerRef.current !== null) {
        window.clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      setActiveAutoHide(null);
      setStudioDockLayout((prev) => {
        const cur = getPanelStripState(prev);
        if (dock === 'float') {
          const orient = getPanelStripOrientation(cur);
          const pos = clampPanelStripScreenPos(
            Math.round(window.innerWidth * 0.5 - (orient === 'horizontal' ? 168 : 22)),
            Math.round(window.innerHeight * 0.25),
            orient,
            window.innerWidth,
            window.innerHeight
          );
          return updatePanelStripState(prev, {
            dock: 'float',
            orientation: orient,
            floatX: pos.x,
            floatY: pos.y,
          });
        }
        const next = updatePanelStripState(prev, { dock, orientation: 'vertical' });
        return migrateStripPanelsToSide(next, dock);
      });
    },
    onPanelStripToggleFloat: () => {
      setStudioDockLayout((prev) => {
        const cur = getPanelStripState(prev);
        const orient = getPanelStripOrientation(cur);
        const pos = clampPanelStripScreenPos(
          Math.round(window.innerWidth * 0.5 - (orient === 'horizontal' ? 168 : 22)),
          Math.round(window.innerHeight * 0.25),
          orient,
          window.innerWidth,
          window.innerHeight
        );
        const toggled = togglePanelStripFloat(prev, pos);
        const nextStrip = getPanelStripState(toggled);
        if (nextStrip.dock === 'left' || nextStrip.dock === 'right') {
          return migrateStripPanelsToSide(toggled, nextStrip.dock);
        }
        return toggled;
      });
    },
    onPanelStripToggleOrientation: () => {
      setStudioDockLayout((prev) => {
        const toggled = togglePanelStripOrientation(prev);
        const strip = getPanelStripState(toggled);
        if (strip.dock !== 'float') return toggled;
        const pos = clampPanelStripScreenPos(
          strip.floatX,
          strip.floatY,
          strip.orientation,
          window.innerWidth,
          window.innerHeight
        );
        return updatePanelStripState(toggled, { floatX: pos.x, floatY: pos.y });
      });
    },
    onPanelStripReorderPanel: (draggedId, targetIndex) => {
      setStudioDockLayout((prev) => reorderPanelStripItem(prev, draggedId, targetIndex));
    },
    onPanelStripAddPanel: (panelId) => {
      setStudioDockLayout((prev) => addPanelToStrip(prev, panelId));
    },
    onPanelStripRemovePanel: (panelId) => {
      if (selectedRightPanelIdRef.current === panelId) {
        setSelectedRightPanelId(null);
        setRightAutoHideMode(false);
      }
      setActiveAutoHide((prev) => (prev?.id === panelId ? null : prev));
      setStudioDockLayout((prev) => {
        const linkedSide = getPanelStripLinkedSide(getPanelStripState(prev));
        const stripped = removePanelFromStrip(prev, panelId);
        const st = stripped.items[panelId];
        if (st && st.dock === linkedSide && !st.autoHide) {
          return setAllSidePanelsAutoHide(stripped, true, linkedSide, panelId);
        }
        return stripped;
      });
    },
    onPanelStripResetPanels: () => {
      setStudioDockLayout((prev) => resetPanelStripOrder(prev));
    },
  };

  const studioTabsSummary = tabs.map((t) => ({
    id: t.id,
    filename: t.doc.metadata.filename,
    entityCount: t.doc.entities.length,
    isDirty: t.id === activeTabId ? isDirty : t.isDirty,
  }));

  const studioSelectedEntitiesSummary =
    selectedIds.size > 0
      ? doc.entities
          .filter((ent) => selectedIds.has(ent.id))
          .map((ent) => ({ id: ent.id, type: ent.type }))
      : [];

  const handleToggleStudioDraftingSetting = (key: 'grid' | 'ortho' | 'osnap' | 'polar') => {
    updateDocument(
      (prev) => ({
        ...prev,
        settings: { ...prev.settings, [key]: !prev.settings[key] },
      }),
      false
    );
  };

  const handleApplyStudioToolbarPreset = (preset: StudioToolbarPresetId) => {
    setStudioDockLayout((prev) => {
      if (preset === 'all') {
        return setToolbarsVisibility(prev, UNIVERSAL_TOOLBAR_IDS);
      }
      if (preset === 'dynamic_only') {
        return setToolbarsVisibility(prev, ['tb_standard', 'tb_dynamic']);
      }
      if (preset === 'minimal') {
        return setToolbarsVisibility(prev, ['tb_standard']);
      }
      return setToolbarsVisibility(prev, CORE_UNIVERSAL_TOOLBAR_IDS);
    });
  };

  const studioToolbarActions: StudioToolbarActions = {
    activeCommand: activeCommand?.id || null,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    selectedEntities: studioSelectedEntitiesSummary,
    gridOn: Boolean(doc.settings.grid),
    orthoOn: Boolean(doc.settings.ortho),
    osnapOn: Boolean(doc.settings.osnap),
    polarOn: Boolean(doc.settings.polar),
    onToggleSetting: handleToggleStudioDraftingSetting,
    onOpenUnits: () => setActiveModal('units'),
    onOpenSettings: () => setActiveModal('settings'),
    onExecuteCommand: startCommand,
    onClearSelection: () => {
      setActiveCommand(null);
      setSelectedIds(new Set());
      scheduleCanvasRender();
    },
    onNewFile: () => createNewDwgTab(),
    onOpenFile: () => startCommand('OPEN'),
    onSaveFile: () => startCommand('SAVE'),
    onSaveCmdFile: () => void saveDocumentAs('cmd', doc.metadata.filename),
    onExportDxf: handleExportDxf,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onOpenPlot: () => setActiveModal('print'),
    onOpenMultiViewport: () => setActiveModal('multi_viewport'),
    onOpenCivilStudio: (tab) => setCivilStudioTab(tab),
    onOpenPlanProfileSplit: () => setPlanProfileSplitOpen(true),
    onOpenRailTool: (tab) => setStudioRailToolModal(tab),
    onOpenPlatformHub: (tab) => setStudioPlatformHubTab(tab),
    visualStyle2d: doc.settings.visualStyle || '2d_wireframe',
    visualStyle3d: doc.settings.visualStyle3d || 'realistic',
    ucsIconVisible: doc.settings.ucsIconVisible !== false,
    ucsIconAtOrigin: Boolean(doc.settings.ucsIconAtOrigin),
    viewCubeVisible: doc.settings.viewCubeVisible !== false,
    navBarVisible: doc.settings.navBarVisible !== false,
    onSetViewPreset: (preset: StudioViewPresetKey) => {
      const presetMap: Record<StudioViewPresetKey, Cad3DViewPreset> = {
        top: 'top',
        bottom: 'bottom',
        front: 'front',
        back: 'back',
        left: 'left',
        right: 'right',
        sw: 'sw_iso',
        se: 'se_iso',
        ne: 'ne_iso',
        nw: 'nw_iso',
      };
      if (preset !== 'top' && moduleMode === '2d') {
        changeModuleMode('3d');
      }
      requestView3dPreset(presetMap[preset]);
      appendLog(`VIEW: Switched to ${preset.toUpperCase()} view.`, 'info');
    },
    onZoomAction: (action: StudioZoomActionKey) => {
      const container = containerRef.current;
      const rect = container?.getBoundingClientRect();
      if (action === 'all') {
        zoomExtents();
        return;
      }
      if (action === 'realtime') {
        startCommand('PAN');
        return;
      }
      if (action === 'center' && rect) {
        recordCameraHistory(cameraRef.current);
        animateCameraTo({ ...cameraRef.current, panX: rect.width / 2, panY: rect.height / 2 }, { durationMs: 180 });
        appendLog('ZOOM: Centered view at WCS origin.', 'info');
        return;
      }
      if (action === 'scale' && rect) {
        recordCameraHistory(cameraRef.current);
        animateCameraTo({ ...cameraRef.current, zoom: Math.max(0.005, Math.min(20, 0.1)) }, { durationMs: 180 });
        appendLog('ZOOM: Applied scale 1:100 preset.', 'info');
        return;
      }
      if (action === 'object' && rect) {
        const selEnts = getSpaceEntities(docRef.current).filter((e) => selectedIdsRef.current.has(e.id));
        if (selEnts.length === 0) {
          zoomExtents();
          return;
        }
        const bbox = getDocumentBBox(selEnts, docRef.current.blocks);
        if (bbox) {
          const w = Math.max(1, bbox.maxX - bbox.minX);
          const h = Math.max(1, bbox.maxY - bbox.minY);
          const z = Math.max(1e-4, Math.min((rect.width * 0.8) / w, (rect.height * 0.8) / h));
          const cx = (bbox.minX + bbox.maxX) / 2;
          const cy = (bbox.minY + bbox.maxY) / 2;
          recordCameraHistory(cameraRef.current);
          animateCameraTo(
            { ...cameraRef.current, zoom: z, panX: rect.width / 2 - cx * z, panY: rect.height / 2 + cy * z },
            { durationMs: 200 }
          );
          appendLog(`ZOOM: Fitted ${selEnts.length} selected object(s).`, 'info');
        }
      }
    },
    onUcsAction: (action: StudioUcsActionKey) => {
      if (action === 'world') {
        updateDocument(
          (prev) => ({
            ...prev,
            activeUcsName: 'WCS',
            settings: { ...prev.settings, ucsOrigin: { x: 0, y: 0 }, ucsAngle: 0, viewRotationDeg: 0, ucsIconVisible: true },
          }),
          true
        );
        appendLog('UCS: Restored World Coordinate System (WCS).', 'info');
      } else if (action === 'origin') {
        startCommand('UCS');
      } else if (action === 'rot_pos' || action === 'rot_neg') {
        const delta = action === 'rot_pos' ? 90 : -90;
        updateDocument(
          (prev) => ({
            ...prev,
            activeUcsName: 'Custom_Z',
            settings: {
              ...prev.settings,
              ucsAngle: (((prev.settings.ucsAngle || 0) + delta) % 360 + 360) % 360,
            },
          }),
          true
        );
        appendLog(`UCS: Rotated Z axis by ${delta > 0 ? '+90°' : '-90°'}.`, 'info');
      } else if (action === 'toggle_icon') {
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, ucsIconVisible: prev.settings.ucsIconVisible === false },
          }),
          false
        );
      } else if (action === 'toggle_origin') {
        updateDocument(
          (prev) => ({
            ...prev,
            settings: { ...prev.settings, ucsIconAtOrigin: !prev.settings.ucsIconAtOrigin },
          }),
          false
        );
      }
      scheduleCanvasRender();
    },
    onSetVisualStyle2d: (style: string) => {
      updateDocument(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, visualStyle: style as DrawingDocument['settings']['visualStyle'] },
        }),
        false
      );
      appendLog(`VISUALSTYLE: Set 2D style to "${style}".`, 'info');
    },
    onSetVisualStyle3d: (style: string) => {
      if (moduleMode === '2d') changeModuleMode('3d');
      updateDocument(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, visualStyle3d: style as Cad3DVisualStyle },
        }),
        false
      );
      appendLog(`VISUALSTYLE: Set 3D style to "${style}".`, 'info');
    },
    onToggleViewCube: () => {
      updateDocument(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, viewCubeVisible: prev.settings.viewCubeVisible === false },
        }),
        false
      );
    },
    onToggleNavBar: () => {
      updateDocument(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, navBarVisible: prev.settings.navBarVisible === false },
        }),
        false
      );
    },
    onApplyDrawOrder: (mode: StudioDrawOrderKey) => {
      if (mode === 'wipeout_back') {
        updateSpaceEntities((ents) => {
          const wipes = ents.filter((e) => e.type === 'polyline' && e.wipeout);
          const rest = ents.filter((e) => !(e.type === 'polyline' && e.wipeout));
          return [...wipes, ...rest];
        }, true);
        scheduleCanvasRender();
        appendLog('DRAWORDER: Sent wipeouts to back.', 'command');
        return;
      }
      const mapped = mode === 'under' ? 'below' : mode;
      if (mapped !== 'text_front' && mapped !== 'hatch_back' && selectedIdsRef.current.size === 0) {
        showSaveToast('Select objects first to change their draw order.', 'error');
        return;
      }
      updateSpaceEntities((ents) => applyDrawOrder(ents, selectedIdsRef.current, mapped), true);
      scheduleCanvasRender();
      appendLog(`DRAWORDER: Applied "${mode.replace('_', ' ')}".`, 'command');
    },
  };

  useEffect(() => {
    const onToolbarCtx = (ev: Event) => {
      const detail = (ev as CustomEvent<ToolbarContextMenuState>).detail;
      if (detail && detail.toolbarId) {
        setContextMenu(null);
        setToolbarContextMenu(detail);
      }
    };
    window.addEventListener('cm-toolbar-context-menu', onToolbarCtx);
    return () => window.removeEventListener('cm-toolbar-context-menu', onToolbarCtx);
  }, []);

  const studioPanelCtx: StudioPanelContextProps = {
    doc,
    selectedIds,
    activeWorkspace: activeStudioWorkspace,
    tabs: studioTabsSummary,
    activeTabId,
    isModelSpace,
    activeLayoutId: doc.activeLayoutId,
    logs,
    activePrompt: activePromptInfo.prompt,
    commandInputRef: studioCommandInputRef,
    onUpdateDocument: updateDocument,
    onExecuteCommand: startCommand,
    onDeleteSelected: () => startCommand('ERASE'),
    onInsertBlock: (blkName) => {
      setActiveCommand({
        id: 'INSERT',
        step: 0,
        points: [],
        refs: [],
        selectedIdsAtStart: [],
        numericParam: 1,
        numericParam2: 0,
        textParam: blkName,
        targetEntityIds: [],
      });
      appendLog(`INSERT: Click insertion point for "${blkName}".`, 'command');
    },
    onImportBlockFile: triggerInsertFileDialog,
    onSwitchTab: switchToTab,
    onCloseTab: closeTab,
    onSwitchLayout: (layId) => switchLayout(layId),
    onNewFile: () => createNewDwgTab(),
    onSaveFile: () => startCommand('SAVE'),
    onSaveCmdFile: () => void saveDocumentAs('cmd', doc.metadata.filename),
    onOpenTemplates: () => setActiveModal('templates'),
    onOpenPlot: () => setActiveModal('print'),
    onOpenMultiViewport: () => setActiveModal('multi_viewport'),
    onOpenCivilStudio: (tab) => setCivilStudioTab(tab),
    onOpenPlanProfileSplit: () => setPlanProfileSplitOpen(true),
    onOpenRailTool: (tab) => setStudioRailToolModal(tab),
    onOpenPlatformHub: (tab) => setStudioPlatformHubTab(tab),
    onSubmitCommand: handleCommandLineSubmit,
    onSelectEntities: (ids) => setSelectedIds(new Set(ids)),
  };

  if (viewerOnlyMode) {
    return <CadMasterViewer onExitToStudio={() => setViewerOnlyMode(false)} />;
  }

  return (
    <div className="flex flex-col w-full h-full bg-[var(--cm-bg)] text-[var(--cm-text)] overflow-hidden">
      {/* Hidden File Inputs for Open/Import & DWG->DXF Converter */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".dwg,.cmd,.cadmaster,.json,.dxf,.dwt,.dws,.svg,.pdf,*/*"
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
      <input
        ref={insertAssetInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleInsertAssetFile(f, insertAssetModeRef.current);
          e.target.value = '';
        }}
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
              onClick={() => setStudioRecoveryOpen(true)}
              className="px-2 py-0.5 bg-[#0e2036] text-[#fde68a] border border-[#f59e0b]/40 rounded"
            >
              Manage All
            </button>
            <button
              onClick={() => setRecoveryDoc(null)}
              className="px-2 py-0.5 bg-[#132844] text-[#cbd5e1] rounded"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* CAD MASTER STUDIO SHELL: Title Bar + Menu Bar + Top Docked Toolbars */}
      {uiShell === 'studio' && (
        <>
          <StudioTitleBar
            tabs={studioTabsSummary}
            activeTabId={activeTabId}
            activeWorkspace={activeStudioWorkspace}
            themePref={themePref}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onSwitchTab={switchToTab}
            onCloseTab={closeTab}
            onNewFile={() => createNewDwgTab()}
            onOpenFile={() => startCommand('OPEN')}
            onSaveFile={() => startCommand('SAVE')}
            onSaveAsFile={() => setSaveFileDialogMode('save_as')}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenPlot={() => setActiveModal('print')}
            onExportDxf={handleExportDxf}
            onOpenDimensions={() => setStudioDimensionsOpen(true)}
            onOpenLayouts={() => setStudioLayoutsOpen(true)}
            onOpenShortcuts={() => setStudioShortcutsOpen(true)}
            onChangeWorkspace={handleChangeStudioWorkspace}
            onChangeTheme={handleChangeThemePref}
            modelWorkspaceBg={modelWorkspaceBg}
            onChangeModelWorkspaceBg={handleChangeModelWorkspaceBg}
            onOpenPalette={() => setStudioPaletteOpen(true)}
          />
          <StudioMenuBar
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            dockLayout={studioDockLayout}
            tabs={studioTabsSummary}
            activeTabId={activeTabId}
            activeWorkspace={activeStudioWorkspace}
            gridOn={Boolean(doc.settings.grid)}
            orthoOn={Boolean(doc.settings.ortho)}
            osnapOn={Boolean(doc.settings.osnap)}
            polarOn={Boolean(doc.settings.polar)}
            onToggleSetting={(key) => {
              updateDocument(
                (prev) => ({
                  ...prev,
                  settings: { ...prev.settings, [key]: !prev.settings[key] },
                }),
                false
              );
            }}
            onSwitchTab={switchToTab}
            onCloseTab={closeTab}
            onChangeWorkspace={handleChangeStudioWorkspace}
            onToggleDockItem={handleToggleStudioDockItem}
            onApplyPreset={handleApplyStudioPreset}
            onApplyToolbarPreset={handleApplyStudioToolbarPreset}
            onToggleLockLayout={() =>
              setStudioDockLayout((prev) => ({ ...prev, locked: !prev.locked }))
            }
            onResetLayout={handleResetStudioDockLayout}
            onOpenDimensions={() => setStudioDimensionsOpen(true)}
            onOpenLayouts={() => setStudioLayoutsOpen(true)}
            onFitFloatingToScreen={handleFitFloatingToScreen}
            onArrangeFloatingWindows={handleArrangeFloatingWindows}
            onOpenShortcuts={() => setStudioShortcutsOpen(true)}
            onOpenImportExport={(mode) => setStudioImportExportMode(mode)}
            onOpenRecovery={() => setStudioRecoveryOpen(true)}
            onCloseOtherTabs={(keepId) => {
              const others = tabsRef.current.filter((t) => t.id !== keepId);
              const dirtyIds = others
                .filter((t) => (t.id === activeTabIdRef.current ? isDirtyRef.current : t.isDirty))
                .map((t) => t.id);
              const cleanIds = others.filter((t) => !dirtyIds.includes(t.id)).map((t) => t.id);
              cleanIds.forEach((id) => closeTab(id, true));
              if (dirtyIds.length > 0) {
                pendingCloseQueueRef.current = dirtyIds.slice(1);
                setPendingCloseTabId(dirtyIds[0]);
              }
            }}
            onCloseAllTabs={() => {
              const all = [...tabsRef.current];
              const dirtyIds = all
                .filter((t) => (t.id === activeTabIdRef.current ? isDirtyRef.current : t.isDirty))
                .map((t) => t.id);
              const cleanIds = all.filter((t) => !dirtyIds.includes(t.id)).map((t) => t.id);
              if (dirtyIds.length === 0) {
                cleanIds.forEach((id) => closeTab(id, true));
                return;
              }
              cleanIds.forEach((id) => closeTab(id, true));
              pendingCloseQueueRef.current = dirtyIds.slice(1);
              setPendingCloseTabId(dirtyIds[0]);
            }}
            uiPrefs={uiPrefs}
            onChangeUiPrefs={(patch) => setUiPrefs((prev) => ({ ...prev, ...patch }))}
            onExecuteCommand={startCommand}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onNewFile={() => createNewDwgTab()}
            onOpenFile={() => startCommand('OPEN')}
            onSaveFile={() => startCommand('SAVE')}
            onSaveCmdFile={() => void saveDocumentAs('cmd', doc.metadata.filename)}
            onSaveAsFile={() => setSaveFileDialogMode('save_as')}
            onExportDxf={handleExportDxf}
            onExportNativeDwg={() => void handleExportNativeDwg()}
            dwgServerAvailable={dwgServerAvailable}
            onExportSvg={handleExportSvg}
            onExportPdf={() => setActiveModal('print')}
            onOpenPlot={() => setActiveModal('print')}
            onOpenSettings={() => setActiveModal('settings')}
            onOpenUnits={() => setActiveModal('units')}
            onOpenTemplates={() => setActiveModal('templates')}
            onImportBlockFile={triggerInsertFileDialog}
            onOpenCloudSync={() => openSystemModal('cloud_sync')}
            onOpenPalette={() => setStudioPaletteOpen(true)}
            onOpenCivilStudio={(tab) => setCivilStudioTab(tab)}
            onOpenPlanProfileSplit={() => setPlanProfileSplitOpen(true)}
            onOpenRailTool={(tab) => setStudioRailToolModal(tab)}
            onOpenMultiViewport={() => setActiveModal('multi_viewport')}
            onOpenPlatformHub={(t) => setStudioPlatformHubTab(t)}
            onOpenHelpCenter={() => setActiveModal('tool_guide')}
            onOpenTutorials={() => setActiveModal('tool_guide')}
            onOpenAbout={() => setActiveModal('about')}
            onOpenAcknowledgements={() => setStudioAcksOpen(true)}
            onOpenPhase1Viewer={() => setViewerOnlyMode(true)}
            onSwitchClassicShell={() => handleChangeUiShell('classic')}
          />
          {!cleanScreen && (
            <StudioRibbon
              activeCommand={activeCommand?.id || null}
              gridOn={Boolean(doc.settings.grid)}
              orthoOn={Boolean(doc.settings.ortho)}
              osnapOn={Boolean(doc.settings.osnap)}
              polarOn={Boolean(doc.settings.polar)}
              onExecuteCommand={startCommand}
              onClearSelection={() => {
                setActiveCommand(null);
                setSelectedIds(new Set());
              }}
              onToggleSetting={(key) => {
                updateDocument(
                  (prev) => ({
                    ...prev,
                    settings: { ...prev.settings, [key]: !prev.settings[key] },
                  }),
                  false
                );
              }}
              onOpenFile={() => startCommand('OPEN')}
              onOpenTemplates={() => setActiveModal('templates')}
              onImportBlockFile={triggerInsertFileDialog}
              onExportDxf={handleExportDxf}
              onExportSvg={handleExportSvg}
              onExportPdf={() => setActiveModal('print')}
              onOpenPlot={() => setActiveModal('print')}
              onOpenUnits={() => setActiveModal('units')}
              onOpenSettings={() => setActiveModal('settings')}
              onOpenMultiViewport={() => setActiveModal('multi_viewport')}
              onOpenPlanProfileSplit={() => setPlanProfileSplitOpen(true)}
              onOpenCivilStudio={(tab) => setCivilStudioTab(tab)}
              onOpenRailTool={(tab) => setStudioRailToolModal(tab)}
              onOpenPlatformHub={(t) => setStudioPlatformHubTab(t)}
              onToggleDockItem={handleToggleStudioDockItem}
              onOpenPalette={() => setStudioPaletteOpen(true)}
            />
          )}
          <StudioTopDockLane
            layout={studioDockLayout}
            toolbarActions={studioToolbarActions}
            panelCtx={studioPanelCtx}
            handlers={studioDockHandlers}
            activeDrag={studioDockDrag}
            activePanelStripDrag={panelStripDrag}
            activeAutoHide={activeAutoHide}
            selectedRightPanelId={selectedRightPanelId}
            rightAutoHideMode={rightAutoHideMode}
          />
        </>
      )}

      {/* Top Classic Menu Bar & Standard Toolbar */}
      {uiShell === 'classic' && (
      <>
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
        recentFiles={listRecentFiles()}
        onOpenRecentFile={(fn) => {
          const loaded = loadRecentFile(fn);
          if (loaded) {
            applyImportedDocument(loaded);
            setTabs((prev) =>
              prev.map((t) =>
                t.id === activeTabIdRef.current
                  ? { ...t, hasSavedOnce: true, lastSaveFormat: 'local' }
                  : t
              )
            );
            showSaveToast(`Opened "${fn}" from Recent Drawings.`, 'success');
          } else {
            showSaveToast(`Could not locate "${fn}" in workspace storage.`, 'error');
          }
        }}
        onFileAction={(act) => {
          const stem = docRef.current.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing';
          if (act === 'new') loadTemplate('blank');
          if (act === 'new_dwg') createNewDwgTab();
          if (act === 'templates') setActiveModal('templates');
          if (act === 'open') startCommand('OPEN');
          if (act === 'insert_file') triggerInsertFileDialog();
          if (act === 'close_tab' || act === 'exit') closeTab(activeTabId);
          if (act === 'save') startCommand('SAVE');
          if (act === 'saveas') startCommand('SAVEAS');
          if (act === 'saveas_modal') setSaveFileDialogMode('save_as');
          if (act === 'export_dwg_2018') void saveDocumentAs('dwg_2018', stem);
          if (act === 'export_dwg_2007') void saveDocumentAs('dwg_2007', stem);
          if (act === 'export_dxf' || act === 'export_dxf_2018') void saveDocumentAs('dxf_2018', stem);
          if (act === 'export_dxf_2007') void saveDocumentAs('dxf_2007', stem);
          if (act === 'export_dxf_r12') void saveDocumentAs('dxf_r12', stem);
          if (act === 'export_dwt') void saveDocumentAs('dwt', stem);
          if (act === 'export_dws') void saveDocumentAs('dws', stem);
          if (act === 'export_cadmaster') void saveDocumentAs('cadmaster', stem);
          if (act === 'export_json') void saveDocumentAs('json', stem);
          if (act === 'export_pdf') void saveDocumentAs('pdf', stem);
          if (act === 'export_svg') handleExportSvg();
          if (act === 'export_png') handleExportPng();
          if (act === 'export_stl') startCommand('STLOUT');
          if (act === 'export_obj') startCommand('OBJOUT');
          if (act === 'export_layout_model') {
            const cur = docRef.current;
            const lay = cur.layouts.find((l) => l.id === cur.activeLayoutId);
            if (!lay || lay.isModel) {
              showSaveToast('Switch to a Paper Layout tab first to export Layout to Model.', 'error');
              return;
            }
            const clonedDoc: DrawingDocument = {
              ...cur,
              metadata: {
                ...cur.metadata,
                filename: `${lay.name.replace(/\s+/g, '_')}_Model.cadmaster`,
              },
              entities: (lay.paperEntities || []).map((e) => ({ ...e, id: createId(e.type) })),
              activeLayoutId: cur.layouts.find((l) => l.isModel)?.id || 'model',
            };
            applyImportedDocument(clonedDoc, null);
            showSaveToast(`Exported "${lay.name}" into new Model Space drawing.`, 'success');
          }
          if (act === 'share_transmit') {
            const payload = serializeNativeDocument(docRef.current);
            const fileOut = normalizeSaveFilename(stem, 'cadmaster');
            void shareLocalFile(fileOut, { text: payload, mimeType: 'application/json' }).then((res) => {
              if (res.shared) {
                showSaveToast(`Shared "${fileOut}".`, 'success');
              } else {
                void saveDocumentAs('cadmaster', stem);
              }
            });
          }
          if (act === 'recover_autosave') {
            const snap = loadAutoRecoverySnapshot();
            if (snap) {
              applyImportedDocument(snap, null);
              showSaveToast(`Recovered autosave "${snap.metadata.filename}".`, 'success');
            } else {
              showSaveToast('No autosave snapshot available.', 'error');
            }
          }
          if (act === 'drawing_props') setActiveModal('dwg_props');
          if (act === 'dwg_info') setActiveModal('dwg_notice');
          if (act === 'print') setActiveModal('print');
        }}
        clipboardCount={clipboard.length}
        hasCopiedLink={Boolean(copiedLink)}
        onEditAction={(act) => {
          if (act === 'undo') handleUndo();
          if (act === 'redo') handleRedo();
          if (act === 'cut_clip') {
            const spaceEnts = getSpaceEntities(docRef.current);
            performCutClipboard(spaceEnts.filter((e) => selectedIds.has(e.id)), null);
          }
          if (act === 'cut_base') startCommand('CUTBASE');
          if (act === 'copy_clip') {
            const spaceEnts = getSpaceEntities(docRef.current);
            performCopyClipboard(spaceEnts.filter((e) => selectedIds.has(e.id)), null);
          }
          if (act === 'copy_base') startCommand('COPYBASE');
          if (act === 'copy_link') performCopyLink();
          if (act === 'paste_clip') startCommand('PASTECLIP');
          if (act === 'paste_block') startCommand('PASTEBLOCK');
          if (act === 'paste_hyperlink') performPasteAsHyperlink();
          if (act === 'paste_orig') performPasteOriginal();
          if (act === 'paste_special') openSystemModal('paste_special');
          if (act === 'ole_links') openSystemModal('ole_links');
          if (act === 'select_all') {
            const next = new Set(visibleEntities.map((e) => e.id));
            selectedIdsRef.current = next;
            setSelectedIds(next);
          }
          if (act === 'deselect') {
            selectedIdsRef.current = new Set();
            setSelectedIds(new Set());
            selectedViewportIdRef.current = null;
            setSelectedViewportId(null);
          }
        }}
        onSetActiveLayer={(layerId) =>
          updateDocument((prev) => ({ ...prev, activeLayerId: layerId }), false)
        }
        onToggleActiveLayerProp={(prop) =>
          updateDocument(
            (prev) => ({
              ...prev,
              layers: prev.layers.map((l) =>
                l.id === prev.activeLayerId ? { ...l, [prop]: !l[prop] } : l
              ),
            }),
            false
          )
        }
        onOpenModal={(m) => setActiveModal(m)}
        onTogglePanelTab={(tab) => {
          setRightTab(tab);
          openSeparatePanelForTab(tab, true);
        }}
        onCreateBlock={() => startCommand('BLOCK')}
        showRightPanels={Boolean(
          RIGHT_STRIP_PANEL_ORDER.some((pid) => {
            const st = studioDockLayout.items[pid];
            return st && st.visible && !st.autoHide;
          })
        )}
        activeRightTab={rightTab}
        onToggleRightPanels={() => {
          studioDockHandlers.onRightStripCollapseToggle?.();
        }}
        multiSelectMode={multiSelectMode}
        selectedCount={selectedIds.size}
        onToggleMultiSelect={toggleMultiSelectPickAdd}
        workspaceMode={workspaceMode}
        onToggleWorkspaceMode={toggleWorkspaceMode}
        onSetWorkspaceMode={setWorkspaceMode}
        workspacePreset={workspacePreset}
        onChangeWorkspacePreset={(preset) => applyWorkspaceProfileById(preset)}
        civilToolspaceOpen={civilToolspaceOpen}
        onToggleCivilToolspace={() => setCivilToolspaceOpen((v) => !v)}
        showCivilEdgeStrips={showCivilEdgeStrips}
        onToggleCivilEdgeStrips={() => setShowCivilEdgeStrips((v) => !v)}
        onOpenCivilStudio={(tab) => setCivilStudioTab(tab)}
        onOpenPlanProfileSplit={() => setPlanProfileSplitOpen(true)}
        onUpdateDocument={updateDocument}
        selectedPolylineId={
          selectedIds.size === 1
            ? (() => {
                const onlyId = Array.from(selectedIds)[0];
                const ent = doc.entities.find((e) => e.id === onlyId);
                return ent?.type === 'polyline' ? ent.id : null;
              })()
            : null
        }
        workspaceProfiles={workspaceSystem.profiles}
        activeWorkspaceId={workspaceSystem.activeWorkspaceId}
        onSelectWorkspaceProfile={applyWorkspaceProfileById}
        onOpenWorkspaceSaveAs={() => setActiveModal('workspace_save_as')}
        onOpenWorkspaceSettings={() => setActiveModal('workspace_settings')}
        ribbonTab={ribbonTab}
        onChangeRibbonTab={setRibbonTab}
        ribbonCollapsed={ribbonCollapsed}
        onToggleRibbonCollapsed={() => setRibbonCollapsed((v) => !v)}
        showFileTabs={showFileTabs}
        onToggleFileTabs={() => setShowFileTabs((v) => !v)}
        showLayoutTabs={showLayoutTabs}
        onToggleLayoutTabs={() => setShowLayoutTabs((v) => !v)}
        showCommandLine={showCommandLine}
        onToggleCommandLine={() => setShowCommandLine((v) => !v)}
        showStatusBar={uiArch.showStatusBar}
        onToggleStatusBar={() => setUiArch((prev) => ({ ...prev, showStatusBar: !prev.showStatusBar }))}
        showRibbon={uiArch.showRibbon}
        lockUi={uiArch.lockUi}
        onToggleLockUi={() => setUiArch((prev) => ({ ...prev, lockUi: !prev.lockUi }))}
        onOpenUiManager={() => setUiManagerOpen(true)}
        cleanScreen={cleanScreen}
        onToggleCleanScreen={() => setCleanScreen((v) => !v)}
        onOpenFind={() => startCommand('FIND')}
        onCycleBgColor={cycleBackgroundColor}
        isModelSpace={isModelSpace}
        onToggleModelPaper={() => {
          const nextId = isModelSpace ? (doc.layouts.find((l) => !l.isModel)?.id || 'layout1') : 'model';
          switchLayout(nextId);
        }}
        onCustomizeToolbar={(tab) => openCustomizeToolbar(tab)}
        toolbarVisibility={Object.fromEntries(
          ALL_TOOLBAR_IDS.map((id) => [id, toolbarConfig[id].visible])
        ) as Partial<Record<ToolbarId, boolean>>}
        toolbarCollapsed={Object.fromEntries(
          ALL_TOOLBAR_IDS.map((id) => [id, Boolean(toolbarConfig[id].collapsed)])
        ) as Partial<Record<ToolbarId, boolean>>}
        onToggleToolbarVisibility={(tab) =>
          setToolbarConfig((prev) => ({
            ...prev,
            [tab]: { ...prev[tab], visible: !prev[tab].visible },
          }))
        }
        onToggleToolbarCollapsed={(tab) =>
          setToolbarConfig((prev) => ({
            ...prev,
            [tab]: { ...prev[tab], collapsed: !prev[tab].collapsed },
          }))
        }
        onExpandAllToolbars={() =>
          setToolbarConfig((prev) => {
            const next = { ...prev };
            for (const id of ALL_TOOLBAR_IDS) {
              next[id] = { ...next[id], collapsed: false };
            }
            return next;
          })
        }
        onCollapseAllToolbars={() =>
          setToolbarConfig((prev) => {
            const next = { ...prev };
            for (const id of ALL_TOOLBAR_IDS) {
              next[id] = { ...next[id], collapsed: true };
            }
            return next;
          })
        }
        onShowAllToolbars={() =>
          setToolbarConfig((prev) => {
            const next = { ...prev };
            for (const id of ALL_TOOLBAR_IDS) {
              next[id] = { ...next[id], visible: true };
            }
            return next;
          })
        }
        onResetToolbars={() =>
          setToolbarConfig(
            cloneToolbarConfig(
              getBuiltInWorkspaceProfile(activeWorkspaceProfile.basePreset).toolbarConfig
            )
          )
        }
        panelDockSide={(() => {
          const stripDock = getPanelStripState(studioDockLayout).dock;
          return stripDock === 'float' ? 'floating' : stripDock;
        })()}
        panelCollapsed={Boolean(rightAutoHideMode)}
        onSetPanelDock={(dock) => {
          setPanelDockConfig((prev) => ({ ...prev, dock, visible: true }));
          studioDockHandlers.onPanelStripDockChange?.(dock === 'floating' ? 'float' : dock);
        }}
        onTogglePanelCollapsed={() => {
          studioDockHandlers.onRightStripCollapseToggle?.();
        }}
        onOpenMultiViewport={() => setActiveModal('multi_viewport')}
        onSwitchLayout={(layoutId) => switchLayout(layoutId)}
        onOpenSystemModal={(m) => openSystemModal(m)}
        onSelectMLeaderStyle={(styleId) => {
          const found = doc.mleaderStyles?.find((s) => s.id === styleId);
          updateDocument((prev) => ({ ...prev, activeMLeaderStyleId: styleId }), false);
          if (found) {
            const isMulti = activeCommand?.id !== 'LEADER';
            updateLeaderDraftOpts((prev) => ({
              ...leaderOptionsFromStyle(found, prev.textHeight, isMulti, doc.activeTextStyleId || 'txt_standard'),
              placementOrder: prev.placementOrder,
            }));
            scheduleCanvasRender();
            appendLog(`Active Multileader style: "${found.name}".`, 'info');
          }
        }}
        onDrawOrder={(mode) => {
          if (
            mode !== 'text_front' &&
            mode !== 'hatch_back' &&
            selectedIdsRef.current.size === 0
          ) {
            showSaveToast('Select objects first to change their draw order.', 'error');
            appendLog('DRAWORDER: Select objects first, or use Bring Text to Front / Send Hatch to Back.', 'error');
            return;
          }
          updateSpaceEntities((ents) => applyDrawOrder(ents, selectedIdsRef.current, mode), true);
          scheduleCanvasRender();
          appendLog(`DRAWORDER: Applied "${mode.replace('_', ' ')}".`, 'command');
        }}
        onUcsPreset={(mode) => {
          updateDocument(
            (prev) => {
              const s = prev.settings;
              if (mode === 'world') {
                return { ...prev, activeUcsName: 'WCS', settings: { ...s, ucsOrigin: { x: 0, y: 0 }, ucsAngle: 0 } };
              }
              if (mode === 'origin') {
                return { ...prev, activeUcsName: 'Custom_Origin', settings: { ...s, ucsOrigin: { x: 0, y: 0 } } };
              }
              const delta = mode === 'rot_pos90' ? 90 : mode === 'rot_neg90' ? -90 : 15;
              return {
                ...prev,
                activeUcsName: 'Custom_Z',
                settings: {
                  ...s,
                  ucsAngle: (((s.ucsAngle || 0) + delta) % 360 + 360) % 360,
                },
              };
            },
            true
          );
          scheduleCanvasRender();
          appendLog(`UCS: Applied preset "${mode}".`, 'command');
        }}
        actionRecording={actionRecording}
        onToggleActionRecording={() => startCommand('ACTRECORD')}
        onStopActionRecording={() => startCommand('ACTSTOP')}
        onToggleImageTransparency={() => {
          const next = !docRef.current.settings.imageTransparency;
          updateDocument(
            (prev) => ({ ...prev, settings: { ...prev.settings, imageTransparency: next } }),
            false
          );
          scheduleCanvasRender();
          showSaveToast(`Image Transparency: ${next ? 'ON' : 'OFF'}.`, 'success');
          appendLog(`IMAGE TRANSPARENCY: ${next ? 'ON' : 'OFF'}.`, 'command');
        }}
        onToggleShowMarkups={() =>
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, showMarkups: prev.settings.showMarkups === false },
            }),
            false
          )
        }
        onToggleLayerPropById={(layerId, prop) =>
          updateDocument(
            (prev) => ({
              ...prev,
              layers: prev.layers.map((l) => (l.id === layerId ? { ...l, [prop]: !l[prop] } : l)),
            }),
            false
          )
        }
        onUpdateActiveLayer={(patch) =>
          updateDocument(
            (prev) => ({
              ...prev,
              layers: prev.layers.map((l) => (l.id === prev.activeLayerId ? { ...l, ...patch } : l)),
            }),
            true
          )
        }
        onQuickInsertBlock={(blockName) => startCommand('INSERT', { textParam: blockName })}
        onSelectTextStyle={(styleId) => {
          const st = doc.textStyles.find((t) => t.id === styleId);
          updateDocument((prev) => ({ ...prev, activeTextStyleId: styleId }), false);
          if (st) appendLog(`Active Text style: "${st.name}".`, 'info');
        }}
        onSelectDimStyle={(styleId) => {
          const ds = doc.dimStyles.find((d) => d.id === styleId);
          updateDocument((prev) => ({ ...prev, activeDimStyleId: styleId }), false);
          if (ds) appendLog(`Active Dimension style: "${ds.name}".`, 'info');
        }}
        onSetAnnoScale={(name, ratio) => {
          updateDocument(
            (prev) => ({ ...prev, settings: { ...prev.settings, annoScale: name, annoScaleRatio: ratio } }),
            false
          );
          appendLog(`Annotation scale set to ${name}.`, 'info');
        }}
        onSetVisualStyle={(visualStyle) => {
          updateDocument(
            (prev) => ({ ...prev, settings: { ...prev.settings, visualStyle } }),
            false
          );
        }}
        onSetVisualStyle3d={(visualStyle3d: Cad3DVisualStyle) => {
          if (moduleMode === '2d') changeModuleMode('3d');
          updateDocument(
            (prev) => ({ ...prev, settings: { ...prev.settings, visualStyle3d } }),
            false
          );
        }}
        onSetProjection3d={(projection3d: 'perspective' | 'orthographic') => {
          if (moduleMode === '2d') changeModuleMode('3d');
          updateDocument(
            (prev) => ({ ...prev, settings: { ...prev.settings, projection3d } }),
            false
          );
        }}
        onSetAnnoAllVisible={(annoAllVisible: boolean) => {
          updateDocument(
            (prev) => ({ ...prev, settings: { ...prev.settings, annoAllVisible } }),
            false
          );
          appendLog(
            annoAllVisible
              ? 'ANNOALLVISIBLE = 1: Showing all annotative scales.'
              : 'ANNOALLVISIBLE = 0: Showing current annotation scale only.',
            'info'
          );
        }}
        onToggleViewCube={() => {
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, viewCubeVisible: prev.settings.viewCubeVisible === false },
            }),
            false
          );
        }}
        onToggleNavBar={() => {
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, navBarVisible: prev.settings.navBarVisible === false },
            }),
            false
          );
        }}
        onSetUcsIcon={(mode) => {
          if (mode === 'wcs') {
            updateDocument(
              (prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  ucsOrigin: { x: 0, y: 0 },
                  ucsAngle: 0,
                  viewRotationDeg: 0,
                  ucsIconVisible: true,
                },
              }),
              false
            );
            appendLog('UCS reset to World (WCS).', 'info');
            return;
          }
          if (mode === 'origin') {
            updateDocument(
              (prev) => ({
                ...prev,
                settings: { ...prev.settings, ucsIconAtOrigin: prev.settings.ucsIconAtOrigin === false },
              }),
              false
            );
            return;
          }
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, ucsIconVisible: prev.settings.ucsIconVisible === false },
            }),
            false
          );
        }}
        onPanStep={(dxFactor, dyFactor) => {
          const rect = containerRef.current?.getBoundingClientRect();
          const w = rect?.width || 800;
          const h = rect?.height || 600;
          recordCameraHistory(cameraRef.current);
          const nextCam = {
            ...cameraRef.current,
            panX: cameraRef.current.panX + dxFactor * w * 0.25,
            panY: cameraRef.current.panY + dyFactor * h * 0.25,
          };
          animateCameraTo(nextCam, { durationMs: 160 });
        }}
        onZoomToSelected={() => {
          const spaceEnts = getSpaceEntities(docRef.current);
          const selectedList = spaceEnts.filter((e) => selectedIdsRef.current.has(e.id));
          if (selectedList.length === 0) {
            appendLog('ZOOM Object: No objects selected — fitting drawing extents instead.', 'info');
            zoomExtents();
            return;
          }
          if (selectedList.length === 1) {
            zoomToEntity(selectedList[0]);
            return;
          }
          const container = containerRef.current;
          if (!container) return;
          const rect = container.getBoundingClientRect();
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const ent of selectedList) {
            const b = getEntityBBox(ent, docRef.current.blocks);
            minX = Math.min(minX, b.minX);
            minY = Math.min(minY, b.minY);
            maxX = Math.max(maxX, b.maxX);
            maxY = Math.max(maxY, b.maxY);
          }
          const w = Math.max(100, maxX - minX);
          const h = Math.max(100, maxY - minY);
          const zoom = Math.min((rect.width * 0.65) / w, (rect.height * 0.65) / h);
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          recordCameraHistory(cameraRef.current);
          const nextCam: ViewportCamera = {
            zoom,
            panX: rect.width / 2 - cx * zoom,
            panY: rect.height / 2 + cy * zoom,
          };
          animateCameraTo(nextCam, { durationMs: 220 });
        }}
        onApplyViewportPresetCount={(count) => {
          const cur = docRef.current;
          let targetLay = cur.layouts.find((l) => l.id === cur.activeLayoutId);
          if (!targetLay || targetLay.isModel) {
            const firstPaper = cur.layouts.find((l) => !l.isModel);
            if (firstPaper) {
              switchLayout(firstPaper.id);
              targetLay = firstPaper;
            } else {
              createNewPaperLayout();
              targetLay = docRef.current.layouts.find((l) => !l.isModel);
            }
          }
          if (!targetLay) return;
          const presetId =
            count === 1
              ? 'single'
              : count === 2
                ? 'two_vertical'
                : count === 3
                  ? 'three_left'
                  : 'four_equal';
          const preset = MULTI_VIEWPORT_PRESETS.find((p) => p.id === presetId) || MULTI_VIEWPORT_PRESETS[0];
          const generated = generateMultiViewportsForLayout(targetLay, cur.entities, cur.blocks, {
            preset: preset.id,
            slots: preset.defaultSlots,
            focusOffsets: count > 1,
          });
          updateDocument(
            (prev) => ({
              ...prev,
              layouts: prev.layouts.map((l) =>
                l.id === targetLay!.id ? { ...l, viewports: generated } : l
              ),
            }),
            true
          );
          if (generated[0]) {
            selectedViewportIdRef.current = generated[0].id;
            setSelectedViewportId(generated[0].id);
          }
          appendLog(`VPORTS: Applied ${preset.label} (${generated.length} viewport${generated.length > 1 ? 's' : ''}).`, 'command');
        }}
        moduleMode={moduleMode}
        onChangeModuleMode={changeModuleMode}
        onRequestView3dPreset={(preset) => {
          if (moduleMode === '2d') changeModuleMode('3d');
          requestView3dPreset(preset);
        }}
        onLayoutAction={handleLayoutRibbonAction}
      />

      {/* DWG FastView Multi-Drawing Tabs Strip */}
      {showFileTabs && !cleanScreen && (
      <div className="flex items-center justify-between gap-1 px-1.5 h-7 bg-[#081323] border-b border-[#1b3456] shrink-0 overflow-x-auto cad-scroll">
        <div className="flex items-center gap-1 min-w-0">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            const isDropOver = dragOverFileTabId === tab.id && dragFileTabId !== tab.id;
            return (
              <div
                key={tab.id}
                draggable={!uiArch.lockUi}
                onDragStart={(e) => {
                  if (uiArch.lockUi) return;
                  setDragFileTabId(tab.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', tab.id);
                }}
                onDragOver={(e) => {
                  if (uiArch.lockUi || !dragFileTabId || dragFileTabId === tab.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverFileTabId !== tab.id) setDragOverFileTabId(tab.id);
                }}
                onDragLeave={() => {
                  if (dragOverFileTabId === tab.id) setDragOverFileTabId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFileTabId && dragFileTabId !== tab.id && !uiArch.lockUi) {
                    setTabs((prev) => {
                      const fromIdx = prev.findIndex((t) => t.id === dragFileTabId);
                      const toIdx = prev.findIndex((t) => t.id === tab.id);
                      return reorderArray(prev, fromIdx, toIdx);
                    });
                  }
                  setDragFileTabId(null);
                  setDragOverFileTabId(null);
                }}
                onDragEnd={() => {
                  setDragFileTabId(null);
                  setDragOverFileTabId(null);
                }}
                className={`group flex items-center gap-1.5 pl-2.5 pr-1 h-5.5 rounded-t text-[11px] border transition-colors shrink-0 max-w-[200px] ${
                  dragFileTabId === tab.id ? 'opacity-50' : ''
                } ${
                  isDropOver
                    ? 'border-l-2 border-l-[#38bdf8] bg-[#132844] text-white'
                    : active
                      ? 'bg-[#0e2036] border-[#38bdf8]/60 border-b-[#1b3456] text-white font-medium'
                      : 'bg-[#0a1728] border-transparent text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#0e2036]'
                }`}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => switchToTab(tab.id)}
                  className="truncate text-left flex items-center gap-1"
                  title={`${tab.doc.metadata.filename} (${tab.doc.entities.length} objects)${uiArch.lockUi ? '' : ' · Drag to reorder'}`}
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
                  className="w-4 h-4 rounded-sm flex items-center justify-center text-[#64748b] hover:text-white hover:bg-[#1a3558]"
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

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center bg-[#071120] border border-[#1b3456] rounded-sm p-0.5 shrink-0"
            role="group"
            aria-label="Workspace View Mode"
          >
            {(['2d', 'split', '3d'] as const).map((m) => {
              const active = moduleMode === m;
              const label = m === '2d' ? '2D' : m === 'split' ? 'Split' : '3D';
              return (
                <button
                  key={m}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => changeModuleMode(m)}
                  title={
                    m === '2d'
                      ? '2D Drafting Viewport'
                      : m === 'split'
                        ? 'Synchronized Split 2D + 3D Modeling Viewports'
                        : 'Interactive 3D Solid Modeling Viewport'
                  }
                  className={`px-2 h-4 rounded-[2px] text-[10px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#38bdf8] text-[#0b1018]'
                      : 'text-[#94a3b8] hover:text-white hover:bg-[#0e2036]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleWorkspaceMode}
            className={`hidden sm:flex items-center gap-1 px-2 h-5 rounded text-[10px] font-semibold border whitespace-nowrap shrink-0 ${
              workspaceMode === 'fastview'
                ? 'bg-[#22c55e]/15 border-[#22c55e]/60 text-[#4ade80]'
                : 'bg-[#0e2036] border-[#1b3456] text-[#94a3b8] hover:text-white'
            }`}
          >
            {workspaceMode === 'fastview' ? <Eye size={11} /> : <Edit3 size={11} />}
            <span>{workspaceMode === 'fastview' ? 'DWG FastView Mode' : 'CAD Edit Mode'}</span>
          </button>
        </div>
      </div>
      )}

      {/* Quick Layer & Properties Strip (shown on Desktop when Classic Workspace or Collapsed Ribbon) */}
      {resolvedPlatform === 'desktop' && !cleanScreen && uiArch.showQuickAccessBar && workspaceMode !== 'fastview' && (workspacePreset === 'classic' || ribbonCollapsed || !uiArch.showRibbon) && (() => {
        const curLay = doc.layers.find((l) => l.id === doc.activeLayerId) || doc.layers[0];
        return (
          <div className="flex items-center gap-2 px-2.5 h-6.5 bg-[#0e2036] border-b border-[#132844] text-[11px] shrink-0 overflow-x-auto cad-scroll">
            <div className="flex items-center gap-1 bg-[#0a1728] border border-[#1b3456] rounded-xs px-1.5 h-5">
              <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: curLay?.color || '#ffffff' }} />
              <select
                value={doc.activeLayerId}
                onChange={(e) => updateDocument((prev) => ({ ...prev, activeLayerId: e.target.value }), false)}
                title="Active Layer"
                className="bg-transparent text-[11px] text-white focus:outline-none max-w-[140px]"
              >
                {doc.layers.map((l) => (
                  <option key={l.id} value={l.id} className="bg-[#0a1728] text-white">
                    {l.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => updateDocument((prev) => ({ ...prev, layers: prev.layers.map((l) => l.id === prev.activeLayerId ? { ...l, visible: !l.visible } : l) }), false)}
                title="Layer On / Off"
                className="p-0.5 text-[#cbd5e1] hover:text-white"
              >
                {curLay?.visible ? <Eye size={11} className="text-[#facc15]" /> : <EyeOff size={11} className="text-[#64748b]" />}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => updateDocument((prev) => ({ ...prev, layers: prev.layers.map((l) => l.id === prev.activeLayerId ? { ...l, frozen: !l.frozen } : l) }), false)}
                title="Layer Freeze / Thaw"
                className="p-0.5 text-[#cbd5e1] hover:text-white"
              >
                <Snowflake size={11} className={curLay?.frozen ? 'text-[#38bdf8]' : 'text-[#64748b]'} />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => updateDocument((prev) => ({ ...prev, layers: prev.layers.map((l) => l.id === prev.activeLayerId ? { ...l, locked: !l.locked } : l) }), false)}
                title="Layer Lock / Unlock"
                className="p-0.5 text-[#cbd5e1] hover:text-white"
              >
                {curLay?.locked ? <Lock size={11} className="text-[#f59e0b]" /> : <Unlock size={11} className="text-[#64748b]" />}
              </button>
            </div>
            <div className="w-px h-3.5 bg-[#132844]" />
            <span className="text-[#94a3b8]">Color:</span>
            <span className="text-[#e2e8f0] font-mono-cad">ByLayer</span>
            <span className="text-[#94a3b8] ml-1">Linetype:</span>
            <span className="text-[#e2e8f0] font-mono-cad">{curLay?.linetype || 'Continuous'}</span>
            <span className="text-[#94a3b8] ml-1">LWT:</span>
            <span className="text-[#e2e8f0] font-mono-cad">{curLay?.lineweight ?? 0.25}mm</span>
            <div className="flex-1" />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => startCommand('PAN')}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-xs hover:bg-[#132844] text-[#cbd5e1]"
            >
              <Hand size={11} />
              <span>Pan</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => startCommand('ZOOM_EXTENTS')}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-xs hover:bg-[#132844] text-[#cbd5e1]"
            >
              <Maximize2 size={11} />
              <span>Extents</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => startCommand('ZOOM_WINDOW')}
              className="flex items-center gap-1 px-1.5 py-0.5 rounded-xs hover:bg-[#132844] text-[#cbd5e1]"
            >
              <ScanSearch size={11} />
              <span>Window</span>
            </button>
          </div>
        );
      })()}
      </>
      )}

      {/* Main CAD Workspace Area */}
      <div ref={workspaceRef} className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* AUTHENTIC CIVIL 3D 2027 LEFT-DOCKED TOOLSPACE (Classic 3D World Workspace) */}
        {uiShell === 'classic' &&
          resolvedPlatform !== 'phone' &&
          !cleanScreen &&
          (workspacePreset === 'world3d' || workspaceSystem.activeWorkspaceId === 'world3d') &&
          civilToolspaceOpen && (
            <div
              style={{ width: resolvedPlatform === 'tablet' ? 236 : 268 }}
              className="shrink-0 h-full overflow-hidden"
            >
              <Civil3DToolspace
                doc={doc}
                onUpdateDocument={updateDocument}
                onRunCommand={startCommand}
                onRequestView3dPreset={(preset) => {
                  if (preset === 'top') {
                    changeModuleMode('2d');
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          visualStyle: '2d_wireframe',
                          visualStyle3d: 'wireframe_3d',
                          projection3d: 'orthographic',
                          viewRotationDeg: 0,
                        },
                      }),
                      false
                    );
                    setView3dPresetRequest((prev) => ({ preset: 'top', seq: (prev?.seq || 0) + 1 }));
                    return;
                  }
                  if (moduleMode === '2d') {
                    changeModuleMode('3d');
                  }
                  setView3dPresetRequest((prev) => ({ preset, seq: (prev?.seq || 0) + 1 }));
                }}
                onOpenPanelTab={(tab) => {
                  setPanelDockConfig((prev) => ({ ...prev, visible: true, collapsed: false, activeTab: tab }));
                  openSeparatePanelForTab(tab);
                }}
                onSelectSolidIds={setSelectedSolidIds}
                onOpenUnits={() => setActiveModal('units')}
                onOpenQuickCalc={() => openSystemModal('quickcalc')}
                onOpenCivilStudio={(tab) => setCivilStudioTab(tab)}
                showLeftStrip={showCivilEdgeStrips}
                onClose={() => setCivilToolspaceOpen(false)}
              />
            </div>
          )}

        {/* LEFT-SIDE CUSTOMIZABLE VERTICAL TOOLBARS (Desktop & Tablet in CAD Edit Mode) */}
        {uiShell === 'classic' && resolvedPlatform !== 'phone' && !cleanScreen && workspaceMode !== 'fastview' && (
          <div className="flex shrink-0">
            {getOrderedToolbarIds(toolbarConfig, 'left', true).map((id) => (
              <VerticalToolbarColumn
                key={id}
                toolbarId={id}
                title={toolbarConfig[id].title}
                tools={TOOLBAR_MASTER_TOOLS[id]}
                config={toolbarConfig[id]}
                activeCommand={activeCommand?.id || null}
                onSelectCommand={startCommand}
                side="left"
                compactTouch={resolvedPlatform === 'tablet'}
                onOpenCustomize={openCustomizeToolbar}
                onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                onStartDragToolbar={startToolbarDrag}
                locked={uiArch.lockUi}
              />
            ))}
          </div>
        )}

        {/* UNIFIED SEPARATE PANELS LEFT DOCK LANE (Studio toolbars+panels, Classic panels-only) */}
        {(uiShell === 'studio' || (resolvedPlatform !== 'phone' && !cleanScreen)) && (
          <StudioLeftDockLane
            layout={studioDockLayout}
            toolbarActions={studioToolbarActions}
            panelCtx={studioPanelCtx}
            handlers={studioDockHandlers}
            activeDrag={studioDockDrag}
            activePanelStripDrag={panelStripDrag}
            activeAutoHide={activeAutoHide}
            selectedRightPanelId={selectedRightPanelId}
            rightAutoHideMode={rightAutoHideMode}
            panelsOnly={uiShell === 'classic'}
          />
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
          {uiShell === 'studio' && !cleanScreen && (
            <StudioDrawingTabsBar
              tabs={studioTabsSummary}
              activeTabId={activeTabId}
              onSwitchTab={switchToTab}
              onCloseTab={closeTab}
              onCloseOthers={(keepId) => {
                const others = tabsRef.current.filter((t) => t.id !== keepId);
                const dirtyIds = others
                  .filter((t) => (t.id === activeTabIdRef.current ? isDirtyRef.current : t.isDirty))
                  .map((t) => t.id);
                const cleanIds = others.filter((t) => !dirtyIds.includes(t.id)).map((t) => t.id);
                cleanIds.forEach((id) => closeTab(id, true));
                if (dirtyIds.length > 0) {
                  pendingCloseQueueRef.current = dirtyIds.slice(1);
                  setPendingCloseTabId(dirtyIds[0]);
                }
              }}
              onCloseAll={() => {
                const all = [...tabsRef.current];
                const dirtyIds = all
                  .filter((t) => (t.id === activeTabIdRef.current ? isDirtyRef.current : t.isDirty))
                  .map((t) => t.id);
                const cleanIds = all.filter((t) => !dirtyIds.includes(t.id)).map((t) => t.id);
                cleanIds.forEach((id) => closeTab(id, true));
                if (dirtyIds.length > 0) {
                  pendingCloseQueueRef.current = dirtyIds.slice(1);
                  setPendingCloseTabId(dirtyIds[0]);
                }
              }}
              onNewFile={() => createNewDwgTab()}
            />
          )}
          {uiShell === 'classic' && resolvedPlatform !== 'phone' && !cleanScreen && workspaceMode !== 'fastview' &&
            getOrderedToolbarIds(toolbarConfig, 'top', true).map((id) => (
              <HorizontalToolbarStrip
                key={`top_${id}`}
                toolbarId={id}
                config={toolbarConfig[id]}
                tools={TOOLBAR_MASTER_TOOLS[id]}
                activeCommand={activeCommand?.id || null}
                onSelectCommand={startCommand}
                onOpenCustomize={openCustomizeToolbar}
                onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                dockSide="top"
                onStartDragToolbar={startToolbarDrag}
                locked={uiArch.lockUi}
              />
            ))}
          <div className="flex-1 flex flex-col sm:flex-row relative overflow-hidden min-w-0 min-h-0">
            {saveToast && (
              <div
                className={`pointer-events-auto absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded border shadow-xl flex items-center gap-2 text-xs font-medium cad-anim-toast ${
                  saveToast.kind === 'error'
                    ? 'bg-[#2a1519]/95 border-[#ef4444]/60 text-[#fecaca]'
                    : 'bg-[#0a1728]/95 border-[#22c55e]/60 text-[#bbf7d0]'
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
            {anipathState?.active && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-2.5 py-1.5 rounded-md border border-[#38bdf8]/65 bg-[#081323]/95 shadow-2xl flex items-center gap-2 text-[11px] text-[#e2e8f0] cad-anim-toast"
              >
                <RotateCw
                  size={13}
                  className={`text-[#38bdf8] shrink-0 ${anipathState.paused ? '' : 'animate-spin'}`}
                  style={{ animationDuration: '2.4s' }}
                />
                <span className="font-semibold text-[#7dd3fc] whitespace-nowrap">ANIPATH</span>
                <span className="text-[#cbd5e1] truncate max-w-[140px]">
                  {anipathState.label}
                  {anipathState.mode === '2d' ? ` (${anipathState.index + 1}/${anipathState.total})` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextPaused = !anipathState.paused;
                    const updated = { ...anipathState, paused: nextPaused };
                    anipathStateRef.current = updated;
                    setAnipathState(updated);
                    if (updated.mode === '2d' && !nextPaused) {
                      runAnipathLoop();
                    }
                  }}
                  title={anipathState.paused ? 'Resume Motion Path' : 'Pause Motion Path'}
                  className="p-1 rounded bg-[#0e2036] hover:bg-[#132844] text-white"
                >
                  {anipathState.paused ? <Play size={12} /> : <Pause size={12} />}
                </button>
                {anipathState.mode === '2d' && (
                  <button
                    type="button"
                    onClick={() => {
                      const updated = { ...anipathState, loop: !anipathState.loop };
                      anipathStateRef.current = updated;
                      setAnipathState(updated);
                    }}
                    title={anipathState.loop ? 'Loop: ON' : 'Loop: OFF'}
                    className={`p-1 rounded border transition-colors ${
                      anipathState.loop
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#7dd3fc]'
                        : 'bg-[#0e2036] border-transparent text-[#94a3b8] hover:text-white'
                    }`}
                  >
                    <Repeat size={12} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopAnipath();
                    appendLog('ANIPATH: Motion path playback stopped.', 'info');
                  }}
                  title="Stop Motion Path (Esc)"
                  className="p-1 rounded bg-[#3a2026] hover:bg-[#7f1d1d] text-[#fecaca]"
                >
                  <Square size={12} />
                </button>
              </div>
            )}
            {importingLabel && (
              <div className="pointer-events-none absolute inset-0 z-30 bg-black/65 flex items-center justify-center">
                <div className="min-w-[260px] max-w-[380px] px-4 py-3 rounded-md bg-[#081323] border border-[#38bdf8]/60 shadow-xl flex flex-col gap-2 text-xs text-[#e2e8f0]">
                  <div className="flex items-center gap-2.5 font-medium">
                    <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-[#38bdf8] border-t-transparent animate-spin shrink-0" />
                    <span className="truncate">{importingLabel}</span>
                  </div>
                  {importingPercent !== null && (
                    <div className="w-full h-1.5 rounded-full bg-[#0e2036] overflow-hidden">
                      <div
                        className="h-full bg-[#38bdf8] transition-all duration-150"
                        style={{ width: `${Math.max(4, Math.min(100, importingPercent))}%` }}
                      />
                    </div>
                  )}
                  {importingDetail && (
                    <div className="text-[11px] text-[#94a3b8] truncate">{importingDetail}</div>
                  )}
                </div>
              </div>
            )}
            {isDragOverFile && (
              <div className="pointer-events-none absolute inset-3 z-30 rounded-md border-2 border-dashed border-[#38bdf8] bg-[#081323]/70 flex items-center justify-center">
                <div className="px-4 py-2 rounded bg-[#081323] border border-[#38bdf8] text-xs font-semibold text-[#38bdf8]">
                  Drop .DWG, .DXF, .SVG, or .CADMASTER file to open
                </div>
              </div>
            )}

            {moduleMode !== '3d' && (
              <div
                ref={containerRef}
                className="flex-1 relative overflow-hidden min-w-0 min-h-0"
                style={{
                  backgroundColor: isModelSpace
                    ? doc.settings.backgroundColor || '#000000'
                    : resolvePaperBackgroundColor(doc),
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setSelectionCycleMenu(null);
                  selectionCycleHoverIdRef.current = null;
                  if (selectionBoxRef.current || selectionLassoRef.current) {
                    selectionBoxRef.current = null;
                    selectionLassoRef.current = null;
                    selectionBoxDraggingRef.current = false;
                    selectionBoxIgnoreNextMouseUpRef.current = false;
                    setIsTwoClickBoxSelecting(false);
                    scheduleCanvasRender();
                  }
                  let ctxVpId: string | null = activeViewportIdRef.current || selectedViewportIdRef.current || null;
                  if (!activeCommand && canvasRef.current) {
                    const effCam = getEffectiveCamera();
                    const scr = getCanvasPoint(e.clientX, e.clientY);
                    const w = screenToWorld(scr, effCam);
                    const hits = hitTestAllEntities(w, visibleEntities, 14 / effCam.zoom, doc.blocks);
                    setContextOverlapHits(hits);
                    if (hits[0] && !selectedIds.has(hits[0].id)) {
                      setSelectedIds(new Set([hits[0].id]));
                    }
                    if (!isModelSpace && activeLayout) {
                      const { height: sheetH } = getPaperSheetSizeMm(activeLayout);
                      const paperPt = screenToWorld(scr, cameraRef.current);
                      const borderVp = hitTestPaperViewportBorder(paperPt, activeLayout, sheetH, 12 / cameraRef.current.zoom);
                      const interiorVp = findViewportAtPaperWorldPoint(paperPt, activeLayout, sheetH);
                      const matchedVp = borderVp || interiorVp;
                      if (matchedVp) {
                        ctxVpId = matchedVp.id;
                        if (!activeViewportIdRef.current && borderVp && !hits[0]) {
                          selectedViewportIdRef.current = borderVp.id;
                          setSelectedViewportId(borderVp.id);
                          scheduleCanvasRender();
                        }
                      }
                    }
                  } else {
                    setContextOverlapHits([]);
                  }
                  setContextViewportId(ctxVpId);
                  setContextMenu({ x: e.clientX, y: e.clientY });
                }}
              >
                {resolvedPlatform !== 'phone' && !cleanScreen && (
                  <NavigationOverlay
                visibleCube={doc.settings.viewCubeVisible !== false}
                visibleNavBar={doc.settings.navBarVisible !== false}
                findBarOpen={findBarOpen}
                viewRotationDeg={doc.settings.viewRotationDeg || 0}
                ucsAngle={doc.settings.ucsAngle || 0}
                visualStyle={doc.settings.visualStyle || '2d_wireframe'}
                visualStyle3d={doc.settings.visualStyle3d || 'realistic'}
                moduleMode={moduleMode}
                activeCommand={activeCommand?.id || null}
                canViewPrev={viewHistory.length > 0}
                canViewNext={viewFuture.length > 0}
                onPanCardinal={(dxFactor, dyFactor) => {
                  const rect = containerRef.current?.getBoundingClientRect();
                  const w = rect?.width || 800;
                  const h = rect?.height || 600;
                  recordCameraHistory(cameraRef.current);
                  const nextCam = {
                    ...cameraRef.current,
                    panX: cameraRef.current.panX + dxFactor * w * 0.25,
                    panY: cameraRef.current.panY + dyFactor * h * 0.25,
                  };
                  animateCameraTo(nextCam, { durationMs: 160 });
                }}
                onZoomExtents={() => zoomExtents()}
                onRotateView={(deltaDeg) => {
                  updateDocument(
                    (prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        viewRotationDeg: (((prev.settings.viewRotationDeg || 0) + deltaDeg) % 360 + 360) % 360,
                      },
                    }),
                    false
                  );
                }}
                onResetRotation={() => {
                  updateDocument(
                    (prev) => ({
                      ...prev,
                      settings: { ...prev.settings, viewRotationDeg: 0 },
                    }),
                    false
                  );
                  zoomExtents();
                }}
                onRunCommand={startCommand}
                onOpenVisualStyles={() => openSystemModal('visualstyles')}
                onOpenNamedViews={() => openSystemModal('view')}
                onChangeModuleMode={changeModuleMode}
                onSelectVisualStyle2d={(visualStyle) =>
                  updateDocument(
                    (prev) => ({ ...prev, settings: { ...prev.settings, visualStyle } }),
                    false
                  )
                }
                onSelectVisualStyle3d={(visualStyle3d) =>
                  updateDocument(
                    (prev) => ({ ...prev, settings: { ...prev.settings, visualStyle3d } }),
                    false
                  )
                }
                onRequestView3dPreset={requestView3dPreset}
                onSetWcsWorld={() => {
                  updateDocument(
                    (prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        ucsOrigin: { x: 0, y: 0 },
                        ucsAngle: 0,
                        viewRotationDeg: 0,
                      },
                    }),
                    false
                  );
                  appendLog('Coordinate system reset to World (WCS).', 'info');
                }}
                onRotateUcs={(deltaDeg) => {
                  updateDocument(
                    (prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        ucsAngle: (((prev.settings.ucsAngle || 0) + deltaDeg) % 360 + 360) % 360,
                      },
                    }),
                    false
                  );
                }}
                onToggleViewCube={() =>
                  updateDocument(
                    (prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        viewCubeVisible: prev.settings.viewCubeVisible === false,
                      },
                    }),
                    false
                  )
                }
                onToggleNavBar={() =>
                  updateDocument(
                    (prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        navBarVisible: prev.settings.navBarVisible === false,
                      },
                    }),
                    false
                  )
                }
                onOpenMultiViewport={() => setActiveModal('multi_viewport')}
              />
            )}
            <StudioWebGL2Overlay
              enabled={doc.entities.length >= 5000 && Boolean(doc.layouts.find((l) => l.id === doc.activeLayoutId)?.isModel)}
              visible={isPanning || isWheelZooming}
              entities={doc.entities}
              layers={doc.layers}
              blocks={doc.blocks}
              textStyles={doc.textStyles}
              linetypeScale={doc.settings.ltscale}
              selectedIds={selectedIds}
              selectionColor={doc.settings.selectionColor}
              lightBg={isLightWorkspaceColor(resolveModelWorkspaceBg(modelWorkspaceBg))}
              bgColor={resolveModelWorkspaceBg(modelWorkspaceBg)}
              camera={camera}
            />
            <canvas
              ref={slideGhostCanvasRef}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 w-full h-full z-[5] ${
                layoutSlideTransition ? 'block' : 'hidden'
              }`}
            />
            <StudioCollabCanvasOverlay
              presence={collabPresence}
              currentUserId={collabCurrentUid}
              camera={camera}
              comments={collabComments}
              lock={collabLock}
              onSelectComment={(c) => {
                setStudioCollabOpen(true);
                const container = containerRef.current;
                if (!container) return;
                const rect = container.getBoundingClientRect();
                const zoom = Math.max(0.05, cameraRef.current.zoom);
                animateCameraTo(
                  {
                    zoom,
                    panX: rect.width / 2 - c.worldX * zoom,
                    panY: rect.height / 2 + c.worldY * zoom,
                  },
                  { durationMs: 220 }
                );
              }}
            />
            <canvas
              ref={canvasRef}
              onMouseEnter={() => setIsPointerOverCanvas(true)}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={() => {
                cursorScreenRef.current = null;
                hoveredIdRef.current = null;
                overlapCountRef.current = 0;
                snapResultRef.current = null;
                lastHoverTooltipIdRef.current = null;
                setHoverTooltip(null);
                if (!gripDragRef.current?.active) {
                  hotGripRef.current = null;
                }
                if (!viewportGripDragRef.current?.active) {
                  hotViewportGripRef.current = null;
                }
                if (bodyDragMoveRef.current?.active) {
                  if (bodyDragMoveRef.current.moved) {
                    const snapDoc = bodyDragMoveRef.current.snapshotDoc;
                    setDoc(docRef.current);
                    const undoLimit = snapDoc.entities.length > 100000 ? 3 : snapDoc.entities.length > 25000 ? 8 : MAX_UNDO;
                    setUndoStack((u) => [...u.slice(-(undoLimit - 1)), snapDoc]);
                    setRedoStack([]);
                    setIsDirty(true);
                  }
                  bodyDragMoveRef.current = null;
                }
                if (panStateRef.current.active) {
                  panStateRef.current.active = false;
                  isPanningRef.current = false;
                  setIsPanning(false);
                }
                setIsPointerOverCanvas(false);
                scheduleCanvasRender();
              }}
              onDoubleClick={handleCanvasDoubleClick}
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              style={
                !isPanning &&
                cursorSpec.mode === 'pickbox' &&
                (resolvedPlatform === 'phone' || !isPointerOverCanvas)
                  ? { cursor: PICKBOX_SVG_CURSOR }
                  : undefined
              }
              className={`w-full h-full block cad-canvas-surface ${
                isPanning
                  ? 'cursor-grabbing'
                  : cursorSpec.mode === 'pan'
                    ? 'cursor-grab'
                    : resolvedPlatform !== 'phone' && isPointerOverCanvas
                      ? 'cursor-none'
                      : cursorSpec.mode === 'zoom'
                        ? 'cursor-zoom-in'
                        : cursorSpec.mode === 'text'
                          ? 'cursor-text'
                          : 'cursor-crosshair'
              }`}
            />

            {/* In-Place On-Canvas Spot Text Editor */}
            {spotTextEdit &&
              (() => {
                const ent = getSpaceEntities(doc).find((item) => item.id === spotTextEdit.entityId);
                if (
                  !ent ||
                  (ent.type !== 'text' &&
                    ent.type !== 'mtext' &&
                    ent.type !== 'attdef' &&
                    ent.type !== 'dimension' &&
                    ent.type !== 'leader')
                ) {
                  return null;
                }
                const effCam = getEffectiveCamera(doc, camera, activeViewportId);
                const scr = worldToScreen(spotTextEdit.worldAnchor, effCam);
                const cw = canvasRef.current?.clientWidth || windowWidth;
                const ch = canvasRef.current?.clientHeight || 560;
                return (
                  <SpotTextEditor
                    key={ent.id}
                    entity={ent}
                    screenAnchor={scr}
                    containerSize={{ width: cw, height: ch }}
                    doc={doc}
                    onCommit={(payload) => handleCommitSpotText(ent.id, payload)}
                    onCancel={() => setSpotTextEdit(null)}
                    onOpenFullLeaderEditor={(ldr, draft) => openFullLeaderEditorForEntity(ldr, draft)}
                  />
                );
              })()}

            {/* Floating On-Canvas Spot Object Quick-Edit Controls (QP) */}
            {quickPropsEnabled &&
              workspaceMode === 'edit' &&
              !activeCommand &&
              !spotTextEdit &&
              !isPanning &&
              !contextMenu &&
              !selectionCycleMenu &&
              !isTwoClickBoxSelecting &&
              !gripDragRef.current?.active &&
              selectedIds.size > 0 &&
              (() => {
                const spaceEnts = getSpaceEntities(doc);
                const selectedEnts = spaceEnts.filter((item) => selectedIds.has(item.id));
                if (selectedEnts.length === 0) return null;
                const sig = selectedEnts.map((e) => e.id).join(',');
                if (sig === spotObjectDismissedSig) return null;
                const effCam = getEffectiveCamera(doc, camera, activeViewportId);
                let minX = Infinity;
                let minY = Infinity;
                let maxX = -Infinity;
                let maxY = -Infinity;
                for (const ent of selectedEnts) {
                  const bb = getEntityBBox(ent, doc.blocks);
                  if (!bb) continue;
                  const s1 = worldToScreen({ x: bb.minX, y: bb.minY }, effCam);
                  const s2 = worldToScreen({ x: bb.maxX, y: bb.maxY }, effCam);
                  minX = Math.min(minX, s1.x, s2.x);
                  maxX = Math.max(maxX, s1.x, s2.x);
                  minY = Math.min(minY, s1.y, s2.y);
                  maxY = Math.max(maxY, s1.y, s2.y);
                }
                const cw = canvasRef.current?.clientWidth || windowWidth;
                const ch = canvasRef.current?.clientHeight || 560;
                if (!Number.isFinite(minX)) {
                  minX = cw / 2 - 40;
                  maxX = cw / 2 + 40;
                  minY = ch / 2 - 20;
                  maxY = ch / 2 + 20;
                }
                return (
                  <SpotObjectEditor
                    entities={selectedEnts}
                    screenBBox={{ minX, minY, maxX, maxY }}
                    containerSize={{ width: cw, height: ch }}
                    doc={doc}
                    onPatchEntities={(ids, updater) => {
                      const idSet = new Set(ids);
                      updateSpaceEntities(
                        (ents) =>
                          ents.map((item) =>
                            idSet.has(item.id) && !isLayerLocked(item.layerId) ? updater(item) : item
                          ),
                        true
                      );
                    }}
                    onRunCommand={(cmd) => startCommand(cmd)}
                    onOpenSpotText={(ent) => openSpotTextForEntity(ent)}
                    onOpenFullLeaderEditor={(ldr) => openFullLeaderEditorForEntity(ldr)}
                    onOpenSystemModal={(modal) => {
                      const only = selectedEnts[0];
                      if (modal === 'bedit' && only?.type === 'blockref') {
                        openSystemModal('bedit', { blockName: only.blockName });
                      } else if (only) {
                        openSystemModal(modal, { entityId: only.id });
                      } else {
                        openSystemModal(modal);
                      }
                    }}
                    onOpenPropertiesPanel={() => {
                      setRightTab('properties');
                      setShowRightPanels(true);
                      openSeparatePanel('panel_properties');
                    }}
                    onDeleteSelected={() => startCommand('ERASE')}
                    onDismiss={() => setSpotObjectDismissedSig(sig)}
                  />
                );
              })()}

            {/* Dismissible On-Canvas Measure Result Card (DIST / AREA / ID) */}
            {measureResult && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="absolute bottom-2.5 left-2.5 z-20 max-w-[300px] rounded-md bg-[#081323]/95 border border-[#22c55e]/60 shadow-xl p-2.5 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#1b3456] pb-1">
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
                      className="px-1.5 py-0.5 rounded bg-[#0e2036] border border-[#23416b] text-[#cbd5e1] hover:text-white flex items-center gap-1 text-[10px]"
                    >
                      {measureCopied ? <Check size={11} className="text-[#4ade80]" /> : <Copy size={11} />}
                      {measureCopied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setMeasureResult(null)}
                      title="Dismiss"
                      className="p-0.5 rounded text-[#94a3b8] hover:text-white hover:bg-[#132844]"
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
                <div className="flex items-center gap-2.5 px-3 py-1.5 rounded bg-[#081323]/92 border border-[#38bdf8]/55 shadow-lg text-xs">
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
                    {isSelectionPhase(activeCommand) &&
                      activeCommand.subSelectMode &&
                      ((activeCommand.subSelectMode === 'fence' && activeCommand.points.length >= 2) ||
                        ((activeCommand.subSelectMode === 'wpolygon' || activeCommand.subSelectMode === 'cpolygon') &&
                          activeCommand.points.length >= 3)) && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleCommandLineSubmit('DONE')}
                          className="px-2 py-0.5 rounded bg-[#0ea5e9] text-[#0f172a] text-[11px] font-semibold hover:bg-[#38bdf8] whitespace-nowrap"
                        >
                          Apply {activeCommand.subSelectMode.toUpperCase()}
                        </button>
                      )}
                    {activeCommand.points.length > 0 &&
                      (isSelectionPhase(activeCommand) ||
                        ['LINE', 'PLINE', 'MLINE', 'SPLINE', 'LEADER', 'MLEADER', 'BOUNDARY', 'AREA', 'FENCE', 'WPOLYGON', 'CPOLYGON'].includes(
                          activeCommand.id
                        )) && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setActiveCommand((prev) => {
                              const nextCmd =
                                prev && prev.points.length > 0
                                  ? { ...prev, points: prev.points.slice(0, -1) }
                                  : prev;
                              activeCommandRef.current = nextCmd;
                              return nextCmd;
                            })
                          }
                          className="px-2 py-0.5 rounded bg-[#0e2036] border border-[#23416b] text-[#e2e8f0] text-[11px] hover:bg-[#132844] whitespace-nowrap"
                        >
                          Undo Pt
                        </button>
                      )}
                    {activeCommand.points.length >= 3 && ['LINE', 'PLINE', 'MLINE', 'SPLINE'].includes(activeCommand.id) && (
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => finishMultiPointCommand(true)}
                        className="px-2 py-0.5 rounded bg-[#0e2036] border border-[#23416b] text-[#fde68a] text-[11px] hover:bg-[#132844] whitespace-nowrap"
                      >
                        Close
                      </button>
                    )}
                    {!isSelectionPhase(activeCommand) &&
                      ((activeCommand.id === 'LINE' && activeCommand.points.length >= 2) ||
                        (activeCommand.id === 'FENCE' && activeCommand.points.length >= 2) ||
                        ((activeCommand.id === 'AREA' || activeCommand.id === 'WPOLYGON' || activeCommand.id === 'CPOLYGON') &&
                          activeCommand.points.length >= 3) ||
                        (activeCommand.id === 'ALIGN' && activeCommand.step >= 1 && activeCommand.points.length === 2) ||
                        (['PLINE', 'MLINE', 'SPLINE', 'LEADER', 'MLEADER', 'BOUNDARY', 'COPY'].includes(activeCommand.id) &&
                          activeCommand.points.length >= 1)) && (
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => finishMultiPointCommand(false)}
                          className="px-2 py-0.5 rounded bg-[#38bdf8] text-[#0f172a] text-[11px] font-semibold hover:bg-[#7dd3fc] whitespace-nowrap"
                        >
                          {activeCommand.id === 'AREA'
                            ? 'Compute'
                            : activeCommand.id === 'ALIGN'
                              ? 'Move (2pt)'
                              : activeCommand.id === 'WPOLYGON' || activeCommand.id === 'CPOLYGON' || activeCommand.id === 'FENCE'
                                ? 'Select'
                                : (activeCommand.id === 'LEADER' || activeCommand.id === 'MLEADER') && activeCommand.points.length >= 2
                                  ? 'Finish & Text'
                                  : 'Finish'}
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
                          : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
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

                {/* Live Inline Leader / Multileader Options Bar */}
                {(activeCommand.id === 'LEADER' || activeCommand.id === 'MLEADER') && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded bg-[#081323]/95 border border-[#38bdf8]/50 text-[10.5px] text-[#e2e8f0] shadow">
                    <select
                      aria-label="Leader Style"
                      value={leaderDraftOpts.styleId}
                      onChange={(e) => {
                        const st = doc.mleaderStyles?.find((s) => s.id === e.target.value);
                        if (!st) return;
                        updateDocument((prev) => ({ ...prev, activeMLeaderStyleId: st.id }), false);
                        updateLeaderDraftOpts((prev) => ({
                          ...leaderOptionsFromStyle(
                            st,
                            prev.textHeight,
                            activeCommand.id === 'MLEADER',
                            doc.activeTextStyleId || 'txt_standard'
                          ),
                          placementOrder: prev.placementOrder,
                        }));
                        scheduleCanvasRender();
                      }}
                      className="bg-[#071120] border border-[#23416b] rounded px-1.5 py-0.5 text-white text-[10.5px] max-w-[122px]"
                    >
                      {(doc.mleaderStyles || []).map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        updateLeaderDraftOpts((prev) => ({
                          ...prev,
                          leaderType: prev.leaderType === 'spline' ? 'straight' : 'spline',
                        }));
                        scheduleCanvasRender();
                      }}
                      className={`px-1.5 py-0.5 rounded border text-[10px] ${
                        leaderDraftOpts.leaderType === 'spline'
                          ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                          : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b]'
                      }`}
                      title="Toggle Straight / Spline (S)"
                    >
                      {leaderDraftOpts.leaderType === 'spline' ? 'Spline (S)' : 'Straight (S)'}
                    </button>
                    <ArrowStylePicker
                      compact
                      ariaLabel="Arrowhead Style"
                      value={leaderDraftOpts.hasArrowhead ? leaderDraftOpts.arrowStyle : 'none'}
                      onChange={(v) => {
                        updateLeaderDraftOpts((prev) => ({ ...prev, hasArrowhead: v !== 'none', arrowStyle: v }));
                        scheduleCanvasRender();
                      }}
                      className="w-[148px]"
                    />
                    <select
                      aria-label="Content Type"
                      value={leaderDraftOpts.contentType}
                      onChange={(e) => {
                        const ct = e.target.value as LeaderDraftOptions['contentType'];
                        updateLeaderDraftOpts((prev) => ({ ...prev, contentType: ct }));
                        scheduleCanvasRender();
                      }}
                      className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                      title="Content type (T/B/N)"
                    >
                      <option value="mtext">MText (T)</option>
                      <option value="block">Tag/Block (B)</option>
                      <option value="none">None (N)</option>
                    </select>
                    {leaderDraftOpts.contentType === 'block' && (
                      <select
                        aria-label="Tag Shape"
                        value={leaderDraftOpts.tagShape}
                        onChange={(e) => {
                          updateLeaderDraftOpts((prev) => ({ ...prev, tagShape: e.target.value as LeaderTagShape }));
                          scheduleCanvasRender();
                        }}
                        className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                      >
                        <option value="circle">Circle</option>
                        <option value="hexagon">Hexagon</option>
                        <option value="square">Square</option>
                        <option value="triangle">Triangle</option>
                        <option value="diamond">Diamond</option>
                        <option value="slot">Slot</option>
                        <option value="block">Block</option>
                      </select>
                    )}
                    <label className="flex items-center gap-1 text-[10px] cursor-pointer" title="Dogleg landing (D)">
                      <input
                        type="checkbox"
                        checked={leaderDraftOpts.hasDogleg}
                        onChange={(e) => {
                          const on = e.target.checked;
                          updateLeaderDraftOpts((prev) => ({
                            ...prev,
                            hasDogleg: on,
                            doglegLength: on ? Math.max(prev.doglegLength, prev.textHeight * 1.25) : 0,
                          }));
                          scheduleCanvasRender();
                        }}
                      />
                      <span>Dogleg</span>
                    </label>
                    {leaderDraftOpts.hasDogleg && (
                      <input
                        type="number"
                        min="0"
                        step="25"
                        aria-label="Dogleg Length"
                        value={Math.round(leaderDraftOpts.doglegLength)}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          updateLeaderDraftOpts((prev) => ({ ...prev, doglegLength: v }));
                          scheduleCanvasRender();
                        }}
                        className="w-12 bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 font-mono-cad text-[10px] text-white"
                        title="Dogleg length"
                      />
                    )}
                    {leaderDraftOpts.contentType === 'mtext' && (
                      <>
                        <select
                          aria-label="Frame Style"
                          value={leaderDraftOpts.frameStyle}
                          onChange={(e) => {
                            updateLeaderDraftOpts((prev) => ({ ...prev, frameStyle: e.target.value as LeaderFrameStyle }));
                            scheduleCanvasRender();
                          }}
                          className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                          title="Text frame (F)"
                        >
                          <option value="none">No Frame</option>
                          <option value="rect">Box</option>
                          <option value="rounded">Rounded</option>
                          <option value="capsule">Capsule</option>
                        </select>
                        <select
                          aria-label="Text Attachment"
                          value={leaderDraftOpts.textAttachment}
                          onChange={(e) => {
                            updateLeaderDraftOpts((prev) => ({ ...prev, textAttachment: e.target.value as LeaderAttachmentMode }));
                            scheduleCanvasRender();
                          }}
                          className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                          title="Text attachment"
                        >
                          <option value="top">Top</option>
                          <option value="middle">Middle</option>
                          <option value="bottom">Bottom</option>
                          <option value="underline_top">UL Top</option>
                          <option value="underline_bottom">UL Bot</option>
                        </select>
                      </>
                    )}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        updateLeaderDraftOpts((prev) => ({ ...prev, backgroundMask: !prev.backgroundMask }));
                        scheduleCanvasRender();
                      }}
                      className={`px-1.5 py-0.5 rounded border text-[10px] ${
                        leaderDraftOpts.backgroundMask
                          ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                          : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b]'
                      }`}
                      title="Toggle background mask (M)"
                    >
                      Mask (M)
                    </button>
                    <select
                      aria-label="Placement Order"
                      value={leaderDraftOpts.placementOrder}
                      onChange={(e) => {
                        const ord = e.target.value as LeaderPlacementOrder;
                        updateLeaderDraftOpts((prev) => ({ ...prev, placementOrder: ord }));
                        setActiveCommand((prev) =>
                          prev ? { ...prev, textParam: ord, points: [], pendingLeaderText: undefined } : prev
                        );
                        scheduleCanvasRender();
                      }}
                      className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                      title="Pick order (H/L/C)"
                    >
                      <option value="head_first">Head 1st (H)</option>
                      <option value="landing_first">Land 1st (L)</option>
                      <option value="content_first">Text 1st (C)</option>
                    </select>
                    <select
                      aria-label="Leader Points Mode"
                      value={leaderDraftOpts.maxPoints}
                      onChange={(e) => {
                        updateLeaderDraftOpts((prev) => ({ ...prev, maxPoints: Number(e.target.value) }));
                      }}
                      className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                      title="Number of picks (2/3/P)"
                    >
                      <option value={2}>2-Pt</option>
                      <option value={3}>3-Pt</option>
                      <option value={0}>Multi</option>
                    </select>
                    <label className="flex items-center gap-1 text-[10px]">
                      <span className="text-[#94a3b8]">H:</span>
                      <input
                        type="number"
                        min="0.1"
                        step="10"
                        aria-label="Leader Text Height"
                        value={leaderDraftOpts.textHeight}
                        onChange={(e) => {
                          const v = Math.max(0.01, Number(e.target.value) || 1);
                          updateLeaderDraftOpts((prev) => ({ ...prev, textHeight: v }));
                          scheduleCanvasRender();
                        }}
                        className="w-12 bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 font-mono-cad text-[10px] text-white"
                      />
                    </label>
                    <select
                      aria-label="Leader Angle Preset"
                      value={leaderDraftOpts.leaderAnglePreset ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        updateLeaderDraftOpts((prev) => ({
                          ...prev,
                          leaderAnglePreset: raw === '' ? null : Number(raw),
                        }));
                        scheduleCanvasRender();
                      }}
                      className="bg-[#071120] border border-[#23416b] rounded px-1 py-0.5 text-white text-[10px]"
                      title="Approach angle preset"
                    >
                      {LEADER_ANGLE_PRESETS.map((ang) => (
                        <option key={ang === null ? 'free' : ang} value={ang === null ? '' : ang}>
                          {ang === null ? 'Angle: Free' : `Angle: ${ang}°`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => openSystemModal('mleaderstyle')}
                      className="px-1.5 py-0.5 rounded bg-[#0f2936] hover:bg-[#163a4d] border border-[#0284c7]/60 text-[#7dd3fc] text-[10px]"
                    >
                      Styles...
                    </button>
                  </div>
                )}

                {activeCommand.id === 'MLEADER_ALIGN' && activeCommand.step >= 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded bg-[#081323]/95 border border-[#38bdf8]/50 text-[10.5px] text-[#e2e8f0] shadow">
                    <span className="text-[#94a3b8]">Axis:</span>
                    {(['vertical', 'horizontal'] as const).map((ax) => (
                      <button
                        key={ax}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setActiveCommand((prev) => (prev ? { ...prev, textParam: ax } : prev));
                          scheduleCanvasRender();
                        }}
                        className={`px-2 py-0.5 rounded border text-[10px] ${
                          (activeCommand.textParam || 'vertical') === ax
                            ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                            : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b]'
                        }`}
                      >
                        {ax === 'vertical' ? 'Vertical (V)' : 'Horizontal (H)'}
                      </button>
                    ))}
                    <label className="flex items-center gap-1 ml-1 text-[10px]">
                      <span className="text-[#94a3b8]">Spacing (0=keep):</span>
                      <input
                        type="number"
                        min="0"
                        step="50"
                        value={activeCommand.numericParam || 0}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setActiveCommand((prev) => (prev ? { ...prev, numericParam: v } : prev));
                          scheduleCanvasRender();
                        }}
                        className="w-16 bg-[#071120] border border-[#23416b] rounded px-1.5 py-0.5 font-mono-cad text-[10px] text-white"
                      />
                    </label>
                  </div>
                )}

                {activeCommand.id === 'MLEADER_COLLECT' && activeCommand.step >= 1 && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded bg-[#081323]/95 border border-[#fbbf24]/50 text-[10.5px] text-[#e2e8f0] shadow">
                    <span className="text-[#94a3b8]">Separator:</span>
                    {(
                      [
                        { id: 'newline', label: 'New Line (N)' },
                        { id: 'comma', label: 'Comma (C)' },
                        { id: 'space', label: 'Space (S)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setActiveCommand((prev) => (prev ? { ...prev, textParam: opt.id } : prev));
                          scheduleCanvasRender();
                        }}
                        className={`px-2 py-0.5 rounded border text-[10px] ${
                          (activeCommand.textParam || 'newline') === opt.id
                            ? 'bg-[#fbbf24] text-[#0f172a] border-[#fde68a] font-semibold'
                            : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => finishMultiPointCommand(false)}
                      className="px-2 py-0.5 rounded bg-[#38bdf8] text-[#0f172a] font-semibold text-[10px] ml-1"
                    >
                      Collect Here
                    </button>
                  </div>
                )}

                {/* Inline Friendly Parameter Bar for Parameterized Commands */}
                {(['OFFSET', 'FILLET', 'CHAMFER', 'LENGTHEN', 'POLYGON', 'MLINE', 'HATCH', 'BHATCH', 'GRADIENT', 'CIRCLE', 'ARC', 'BREAK', 'RECTANG', 'DIMLINEAR', 'DIMALIGNED'].includes(activeCommand.id) ||
                  (activeCommand.id === 'ALIGN' && activeCommand.step >= 1) ||
                  (activeCommand.id === 'ROTATE' && activeCommand.step >= 1) ||
                  (activeCommand.id === 'SCALE' && activeCommand.step >= 1) ||
                  (activeCommand.id === 'MIRROR' && activeCommand.step >= 1)) && (
                  <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded bg-[#081323]/95 border border-[#23416b] text-[11px] shadow">
                    {['OFFSET', 'FILLET', 'CHAMFER', 'LENGTHEN', 'POLYGON', 'MLINE', 'HATCH', 'BHATCH', 'GRADIENT'].includes(activeCommand.id) && (
                      <>
                        {activeCommand.id === 'OFFSET' && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) =>
                                prev ? { ...prev, throughMode: !prev.throughMode } : prev
                              )
                            }
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                              activeCommand.throughMode
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                            }`}
                          >
                            Through (T)
                          </button>
                        )}
                        {activeCommand.id === 'LENGTHEN' && (
                          <div className="flex items-center gap-1">
                            {(
                              [
                                { id: 'delta', label: 'Delta (DE)' },
                                { id: 'total', label: 'Total (T)' },
                                { id: 'percent', label: 'Percent (PE)' },
                              ] as const
                            ).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() =>
                                  setActiveCommand((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          lengthenMode: m.id,
                                          numericParam:
                                            m.id === 'percent' && prev.numericParam <= 0
                                              ? 150
                                              : m.id === 'total' && prev.numericParam <= 0
                                                ? 1000
                                                : prev.numericParam,
                                        }
                                      : prev
                                  )
                                }
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                  (activeCommand.lengthenMode || 'delta') === m.id
                                    ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                    : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        )}
                        {!(activeCommand.id === 'OFFSET' && activeCommand.throughMode) && (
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
                                        ? activeCommand.lengthenMode === 'total'
                                          ? 'Total:'
                                          : activeCommand.lengthenMode === 'percent'
                                            ? 'Percent %:'
                                            : 'Delta:'
                                        : activeCommand.id === 'HATCH' || activeCommand.id === 'BHATCH' || activeCommand.id === 'GRADIENT'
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
                                          numericParam2:
                                            prev.id === 'CHAMFER' || prev.id === 'HATCH' || prev.id === 'BHATCH' || prev.id === 'GRADIENT'
                                              ? prev.numericParam2
                                              : val,
                                        }
                                      : prev
                                  );
                                }
                              }}
                              className="w-16 px-1.5 py-0.5 rounded bg-[#071120] border border-[#23416b] text-white font-mono-cad text-[11px]"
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
                                  className="w-16 px-1.5 py-0.5 rounded bg-[#071120] border border-[#23416b] text-white font-mono-cad text-[11px]"
                                />
                              </>
                            )}
                            {activeCommand.id === 'HATCH' || activeCommand.id === 'BHATCH' || activeCommand.id === 'GRADIENT' ? (
                              <>
                                <span className="text-[#94a3b8]">Ang°:</span>
                                <input
                                  type="number"
                                  value={activeCommand.numericParam2}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    if (Number.isFinite(val)) {
                                      setActiveCommand((prev) => (prev ? { ...prev, numericParam2: val } : prev));
                                    }
                                  }}
                                  className="w-14 px-1.5 py-0.5 rounded bg-[#071120] border border-[#23416b] text-white font-mono-cad text-[11px]"
                                />
                                <select
                                  aria-label="Hatch pattern selector"
                                  value={activeCommand.textParam || 'ANSI31'}
                                  onChange={(e) => {
                                    const nextPat = e.target.value as HatchPatternName;
                                    setActiveCommand((prev) => (prev ? { ...prev, textParam: nextPat } : prev));
                                    updateDocument(
                                      (prev) => ({ ...prev, settings: { ...prev.settings, hatchPattern: nextPat } }),
                                      false
                                    );
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[#071120] border border-[#23416b] text-white font-mono-cad text-[11px]"
                                >
                                  {HATCH_CATEGORIES.filter((cat) => cat !== 'All').map((cat) => (
                                    <optgroup key={cat} label={cat}>
                                      {HATCH_PATTERN_CATALOG.filter((p) => p.category === cat).map((p) => (
                                        <option key={p.id} value={p.id}>
                                          {p.id}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                                {(['ANSI31', 'AR-CONC', 'GRAVEL', 'BRICK', 'GRID', 'SOLID', 'GRADIENT'] as const).map((pat) => (
                                  <button
                                    key={pat}
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      setActiveCommand((prev) => (prev ? { ...prev, textParam: pat } : prev));
                                      updateDocument(
                                        (prev) => ({ ...prev, settings: { ...prev.settings, hatchPattern: pat } }),
                                        false
                                      );
                                    }}
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-cad ${
                                      (activeCommand.textParam || 'ANSI31') === pat
                                        ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                        : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                                    }`}
                                  >
                                    {pat}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => {
                                    const nextDbl = !(activeCommand.multiple ?? doc.settings.hatchDouble ?? false);
                                    setActiveCommand((prev) => (prev ? { ...prev, multiple: nextDbl } : prev));
                                    updateDocument(
                                      (prev) => ({ ...prev, settings: { ...prev.settings, hatchDouble: nextDbl } }),
                                      false
                                    );
                                  }}
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                    activeCommand.multiple ?? doc.settings.hatchDouble
                                      ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                      : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                                  }`}
                                >
                                  Double +90°
                                </button>
                                <select
                                  aria-label="Hatch island style"
                                  value={doc.settings.hatchStyle ?? 0}
                                  onChange={(e) => {
                                    const val = Number(e.target.value) as 0 | 1 | 2;
                                    updateDocument(
                                      (prev) => ({ ...prev, settings: { ...prev.settings, hatchStyle: val } }),
                                      false
                                    );
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-[#071120] border border-[#23416b] text-[#cbd5e1] text-[10px]"
                                  title="Island Detection Style"
                                >
                                  <option value={0}>Island: Normal</option>
                                  <option value={1}>Island: Outer</option>
                                  <option value={2}>Island: Ignore</option>
                                </select>
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => {
                                    const targetModal = activeCommand.id === 'GRADIENT' ? 'gradient' : 'bhatch';
                                    setActiveCommand(null);
                                    openSystemModal(targetModal);
                                  }}
                                  className="px-2 py-0.5 rounded bg-[#1d4ed8] hover:bg-[#2563eb] border border-[#60a5fa] text-white text-[10px] font-semibold"
                                >
                                  Swatches & Settings (T)...
                                </button>
                              </>
                            ) : (
                              (activeCommand.id === 'POLYGON'
                                ? [3, 4, 5, 6, 8, 12]
                                : activeCommand.id === 'FILLET' || activeCommand.id === 'CHAMFER'
                                  ? [0, 50, 100, 150, 300]
                                  : activeCommand.id === 'LENGTHEN'
                                    ? activeCommand.lengthenMode === 'total'
                                      ? [500, 1000, 2000, 3000]
                                      : activeCommand.lengthenMode === 'percent'
                                        ? [50, 75, 150, 200]
                                        : [-200, 100, 200, 500, 1000]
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
                                      : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                                  }`}
                                >
                                  {preset}
                                </button>
                              ))
                            )}
                          </>
                        )}
                        {(activeCommand.id === 'FILLET' || activeCommand.id === 'CHAMFER') && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) => (prev ? { ...prev, multiple: !prev.multiple } : prev))
                            }
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ml-1 ${
                              activeCommand.multiple
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                            }`}
                          >
                            Multiple (M)
                          </button>
                        )}
                        {activeCommand.id === 'POLYGON' && (
                          <>
                            <span className="text-[#94a3b8] ml-1">Mode:</span>
                            {[
                              { id: 'I', label: 'Inscribed (I)' },
                              { id: 'C', label: 'Circumscribed (C)' },
                            ].map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() =>
                                  setActiveCommand((prev) => (prev ? { ...prev, textParam: m.id } : prev))
                                }
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                  (activeCommand.textParam || 'I') === m.id
                                    ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                    : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </>
                        )}
                      </>
                    )}
                    {activeCommand.id === 'CIRCLE' && (
                      <>
                        <span className="text-[#94a3b8]">Method:</span>
                        {[
                          { id: 'R', label: 'Center-Radius' },
                          { id: 'D', label: 'Center-Diameter' },
                          { id: '2P', label: '2-Point (2P)' },
                          { id: '3P', label: '3-Point (3P)' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) => (prev ? { ...prev, textParam: m.id, points: [] } : prev))
                            }
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                              (activeCommand.textParam || 'R') === m.id
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'BREAK' && (
                      <>
                        <span className="text-[#94a3b8]">Mode:</span>
                        {[
                          { twoPt: false, label: 'At Point (1P)' },
                          { twoPt: true, label: '2-Point Gap (2P)' },
                        ].map((m) => (
                          <button
                            key={m.label}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) =>
                                prev
                                  ? { ...prev, breakTwoPoint: m.twoPt, targetEntityIds: [], pickPoints: [] }
                                  : prev
                              )
                            }
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                              Boolean(activeCommand.breakTwoPoint) === m.twoPt
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'RECTANG' && (
                      <>
                        <span className="text-[#94a3b8]">Input:</span>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setActiveCommand((prev) =>
                              prev ? { ...prev, rectDimMode: !prev.rectDimMode } : prev
                            )
                          }
                          className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                            activeCommand.rectDimMode
                              ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                              : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                          }`}
                        >
                          Dimensions (D)
                        </button>
                        <span className="text-[10px] text-[#94a3b8] font-mono-cad">e.g. 500x300</span>
                      </>
                    )}
                    {(activeCommand.id === 'DIMLINEAR' || activeCommand.id === 'DIMALIGNED') && (
                      <>
                        <span className="text-[#94a3b8]">Mode:</span>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setActiveCommand((prev) =>
                              prev ? { ...prev, dimSelectObj: !prev.dimSelectObj, points: [] } : prev
                            )
                          }
                          className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                            activeCommand.dimSelectObj
                              ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                              : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                          }`}
                        >
                          Select Object (O)
                        </button>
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
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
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
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'MIRROR' && activeCommand.step >= 1 && (
                      <>
                        <span className="text-[#94a3b8]">Source:</span>
                        {[
                          { erase: false, label: 'Keep Source (N)' },
                          { erase: true, label: 'Erase Source (Y)' },
                        ].map((m) => (
                          <button
                            key={m.label}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() =>
                              setActiveCommand((prev) => (prev ? { ...prev, eraseSource: m.erase } : prev))
                            }
                            className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                              Boolean(activeCommand.eraseSource) === m.erase
                                ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                                : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </>
                    )}
                    {activeCommand.id === 'ROTATE' && activeCommand.step >= 1 && (
                      <>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setActiveCommand((prev) => (prev ? { ...prev, copyMode: !prev.copyMode } : prev))
                          }
                          className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                            activeCommand.copyMode
                              ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                              : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                          }`}
                        >
                          Copy (C)
                        </button>
                        {activeCommand.points.length === 1 && (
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
                                  if (activeCommand.copyMode) {
                                    updateSpaceEntities(
                                      (ents) => [
                                        ...ents,
                                        ...ents
                                          .filter((ent) => selSet.has(ent.id))
                                          .map((ent) => ({
                                            ...rotateEntity(ent, base, degToRad(deg)),
                                            id: createId(ent.type),
                                          })),
                                      ],
                                      true
                                    );
                                  } else {
                                    updateSpaceEntities(
                                      (ents) =>
                                        ents.map((ent) =>
                                          selSet.has(ent.id) && !isLayerLocked(ent.layerId)
                                            ? rotateEntity(ent, base, degToRad(deg))
                                            : ent
                                        ),
                                      true
                                    );
                                  }
                                  setActiveCommand(null);
                                  appendLog(`ROTATE: Rotated ${selSet.size} object(s) by ${deg}°.`, 'info');
                                }}
                                className="px-1.5 py-0.5 rounded bg-[#0e2036] border border-[#23416b] text-[#e2e8f0] hover:bg-[#38bdf8] hover:text-[#0f172a] font-mono-cad text-[10px]"
                              >
                                {deg}°
                              </button>
                            ))}
                          </>
                        )}
                      </>
                    )}
                    {activeCommand.id === 'SCALE' && activeCommand.step >= 1 && (
                      <>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() =>
                            setActiveCommand((prev) => (prev ? { ...prev, copyMode: !prev.copyMode } : prev))
                          }
                          className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                            activeCommand.copyMode
                              ? 'bg-[#38bdf8] text-[#0f172a] border-[#7dd3fc] font-semibold'
                              : 'bg-[#0e2036] text-[#cbd5e1] border-[#23416b] hover:text-white'
                          }`}
                        >
                          Copy (C)
                        </button>
                        {activeCommand.points.length >= 1 && (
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
                                  if (activeCommand.copyMode) {
                                    updateSpaceEntities(
                                      (ents) => [
                                        ...ents,
                                        ...ents
                                          .filter((ent) => selSet.has(ent.id))
                                          .map((ent) => ({
                                            ...scaleEntity(ent, base, fac),
                                            id: createId(ent.type),
                                          })),
                                      ],
                                      true
                                    );
                                  } else {
                                    updateSpaceEntities(
                                      (ents) =>
                                        ents.map((ent) =>
                                          selSet.has(ent.id) && !isLayerLocked(ent.layerId)
                                            ? scaleEntity(ent, base, fac)
                                            : ent
                                        ),
                                      true
                                    );
                                  }
                                  setActiveCommand(null);
                                  appendLog(`SCALE: Scaled ${selSet.size} object(s) by ${fac}x.`, 'info');
                                }}
                                className="px-1.5 py-0.5 rounded bg-[#0e2036] border border-[#23416b] text-[#e2e8f0] hover:bg-[#38bdf8] hover:text-[#0f172a] font-mono-cad text-[10px]"
                              >
                                {fac}×
                              </button>
                            ))}
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}

                {showHudGuide &&
                  (() => {
                    const def = getCommandDefinition(activeCommand.id);
                    if (!def) return null;
                    return (
                      <div className="w-full max-w-lg rounded bg-[#081323]/95 border border-[#38bdf8]/40 px-3 py-2 text-[11px] text-[#cbd5e1] shadow-xl space-y-1">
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
                className="absolute top-2.5 right-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#081323]/95 border border-[#38bdf8]/60 shadow-xl text-xs cad-anim-toast"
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
                  className="w-40 sm:w-52 bg-[#071120] border border-[#1b3456] rounded px-2 py-0.5 text-white text-[11px] focus:outline-none focus:border-[#38bdf8]"
                />
                <span className="font-mono-cad text-[10px] text-[#94a3b8] min-w-[42px] text-center">
                  {findMatches.length > 0 ? `${findMatchIndex + 1}/${findMatches.length}` : '0/0'}
                </span>
                <button
                  type="button"
                  disabled={findMatches.length === 0}
                  onClick={() => jumpToFindMatch(findMatchIndex - 1)}
                  title="Previous Match"
                  className="p-1 rounded bg-[#0e2036] text-[#e2e8f0] hover:bg-[#132844] disabled:opacity-35"
                >
                  <ChevronUp size={13} />
                </button>
                <button
                  type="button"
                  disabled={findMatches.length === 0}
                  onClick={() => jumpToFindMatch(findMatchIndex + 1)}
                  title="Next Match"
                  className="p-1 rounded bg-[#0e2036] text-[#e2e8f0] hover:bg-[#132844] disabled:opacity-35"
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
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#081323]/92 border border-[#23416b] shadow-2xl text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => zoomExtents()}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  <Maximize2 size={12} />
                  <span>Fit</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('DIST')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  <Ruler size={12} />
                  <span>Dist</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('AREA')}
                  className="px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  Area
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('ID')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  <LocateFixed size={12} />
                  <span>ID</span>
                </button>
                <button
                  type="button"
                  onClick={() => startCommand('FIND')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  <Search size={12} />
                  <span>Find</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRightTab('layers');
                    toggleSeparatePanel('panel_layers');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  <Layers size={12} />
                  <span>Layers</span>
                </button>
                <button
                  type="button"
                  onClick={cycleBackgroundColor}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0e2036] hover:bg-[#132844] text-[#e2e8f0]"
                >
                  <Palette size={12} />
                  <span>BG</span>
                </button>
                <div className="w-px h-4 bg-[#132844] mx-0.5" />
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

            {/* Hover Quick-Info Entity Tooltip */}
            {hoverTooltip && !selectionCycleMenu && !isPanning && !isWheelZooming && doc.settings.hoverTooltipEnabled !== false && (
              <div
                aria-hidden="true"
                style={{
                  left: Math.max(8, Math.min(hoverTooltip.screenX + 18, window.innerWidth - 256)),
                  top: Math.max(8, Math.min(hoverTooltip.screenY - 52, window.innerHeight - 68)),
                }}
                className="pointer-events-none fixed z-40 px-2.5 py-1.5 rounded border border-[var(--cm-border)] cm-surface-solid shadow-xl text-[10.5px] leading-tight text-[var(--cm-text)] max-w-[248px]"
              >
                <div className="flex items-center justify-between gap-2 font-semibold truncate">
                  <span className="truncate">{hoverTooltip.summary.title}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    {hoverTooltip.summary.locked && (
                      <span className="px-1 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[8.5px] font-mono-cad text-amber-300 leading-none">
                        LOCKED
                      </span>
                    )}
                    {hoverTooltip.overlapTotal > 1 && (
                      <span className="text-[9.5px] font-mono-cad text-[var(--cm-cyan)]">
                        {hoverTooltip.overlapIndex}/{hoverTooltip.overlapTotal} · Tab
                      </span>
                    )}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-[var(--cm-text-muted)] font-mono-cad truncate">
                  <span className="truncate">{hoverTooltip.summary.layer}</span>
                  <span>·</span>
                  <span>{hoverTooltip.summary.color}</span>
                  {hoverTooltip.summary.metric && (
                    <>
                      <span>·</span>
                      <span className="text-[var(--cm-cyan)]">{hoverTooltip.summary.metric}</span>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Selection Cycling Overlapping Object Picker */}
            {selectionCycleMenu && (
              <div
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                style={{
                  left: Math.max(8, Math.min(selectionCycleMenu.screenX + 12, window.innerWidth - 236)),
                  top: Math.max(8, Math.min(selectionCycleMenu.screenY + 12, window.innerHeight - 240)),
                }}
                className="fixed z-50 w-56 bg-[#0a1728]/98 border border-[#38bdf8]/65 rounded shadow-2xl overflow-hidden text-xs cad-anim-menu"
              >
                <div className="flex items-center justify-between px-2.5 py-1.5 bg-[#0e2036] border-b border-[#1b3456]">
                  <span className="font-semibold text-[11px] text-[#e2e8f0]">
                    Selection ({selectionCycleMenu.hits.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectionCycleMenu(null);
                      selectionCycleHoverIdRef.current = null;
                      scheduleCanvasRender();
                    }}
                    className="p-0.5 rounded text-[#94a3b8] hover:text-white hover:bg-[#132844]"
                    aria-label="Close selection picker"
                  >
                    <X size={12} />
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto cad-scroll divide-y divide-[#1b3456]">
                  {selectionCycleMenu.hits.map((ent) => {
                    const lay = doc.layers.find((l) => l.id === ent.layerId);
                    const swatchColor =
                      ent.color && ent.color !== 'BYLAYER' && ent.color !== 'BYBLOCK'
                        ? ent.color
                        : lay?.color || '#cbd5e1';
                    const isSelected = selectedIds.has(ent.id);
                    return (
                      <button
                        key={ent.id}
                        type="button"
                        onMouseEnter={() => {
                          selectionCycleHoverIdRef.current = ent.id;
                          scheduleCanvasRender();
                        }}
                        onMouseLeave={() => {
                          if (selectionCycleHoverIdRef.current === ent.id) {
                            selectionCycleHoverIdRef.current = null;
                            scheduleCanvasRender();
                          }
                        }}
                        onClick={(ev) => {
                          selectEntityViaPick(
                            ent.id,
                            selectionCycleMenu.additive,
                            selectionCycleMenu.inCmdSelect,
                            ev.altKey
                          );
                          setSelectionCycleMenu(null);
                          selectionCycleHoverIdRef.current = null;
                          scheduleCanvasRender();
                        }}
                        className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#38bdf8]/15 text-[#7dd3fc]'
                            : 'text-[#e2e8f0] hover:bg-[#0e2036]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs border border-white/30 shrink-0"
                            style={{ backgroundColor: swatchColor }}
                          />
                          <span className="font-medium truncate">{ent.type.toUpperCase()}</span>
                        </span>
                        <span className="text-[10px] font-mono-cad text-[#94a3b8] truncate max-w-[92px]">
                          {lay?.name || ent.layerId}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Right-Click / Long-Press Context Menu */}
            {contextMenu && (
              <div
                style={{ left: Math.min(contextMenu.x, window.innerWidth - 196), top: Math.min(contextMenu.y, window.innerHeight - 320) }}
                className="fixed z-50 w-52 bg-[#0e2036] border border-[#23416b] rounded shadow-2xl py-1 text-xs cad-anim-menu"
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
                {contextOverlapHits.length > 1 && (
                  <CtxItem
                    label={`Select Overlapping (${contextOverlapHits.length})...`}
                    onClick={() => {
                      const pos = { x: contextMenu.x, y: contextMenu.y };
                      setContextMenu(null);
                      setSelectionCycleMenu({
                        screenX: pos.x,
                        screenY: pos.y,
                        hits: contextOverlapHits,
                        additive: false,
                        inCmdSelect: isSelectionPhase(activeCommand),
                      });
                    }}
                  />
                )}
                <CtxItem
                  label={multiSelectMode ? 'Auto Multi-Select: ON' : 'Auto Multi-Select: OFF'}
                  onClick={() => {
                    setContextMenu(null);
                    toggleMultiSelectPickAdd();
                  }}
                />
                <CtxItem
                  label={doc.settings.lassoSelect ? 'Lasso Drag: ON' : 'Lasso Drag: OFF'}
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('LASSO');
                  }}
                />
                <CtxItem
                  label={doc.settings.selectionCycling !== false ? 'Selection Cycling: ON' : 'Selection Cycling: OFF'}
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('SCYCLE');
                  }}
                />
                <div className="my-1 border-t border-[#1b3456]" />
                <CtxItem
                  label="Select All (Ctrl+A)"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('SELECTALL');
                  }}
                />
                <CtxItem
                  label="Window Polygon (WP)"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('WPOLYGON');
                  }}
                />
                <CtxItem
                  label="Crossing Polygon (CPOLY)"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('CPOLYGON');
                  }}
                />
                <CtxItem
                  label="Fence Select (FS)"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('FENCE');
                  }}
                />
                <CtxItem
                  label="Quick Select... (QS)"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('QSELECT');
                  }}
                />
                <CtxItem
                  label="Selection Filter... (FI)"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('FILTER');
                  }}
                />
                <CtxItem
                  label="Invert Selection"
                  onClick={() => {
                    setContextMenu(null);
                    startCommand('INVERTSELECT');
                  }}
                />
                {previousSelectionIdsRef.current.size > 0 && (
                  <CtxItem
                    label="Select Previous (PREV)"
                    onClick={() => {
                      setContextMenu(null);
                      startCommand('SELECTPREV');
                    }}
                  />
                )}
                {selectedIds.size === 1 &&
                  (() => {
                    const onlyEnt = getSpaceEntities(doc).find((item) => selectedIds.has(item.id));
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
                    <div className="my-1 border-t border-[#1b3456]" />
                    <CtxItem
                      label="Select Similar (SS)"
                      onClick={() => {
                        setContextMenu(null);
                        startCommand('SELECTSIMILAR');
                      }}
                    />
                    <CtxItem
                      label="Isolate Selected"
                      onClick={() => {
                        setContextMenu(null);
                        startCommand('ISOLATEOBJECTS');
                      }}
                    />
                    <CtxItem
                      label="Hide Selected"
                      onClick={() => {
                        setContextMenu(null);
                        startCommand('HIDEOBJECTS');
                      }}
                    />
                    <CtxItem
                      label="Deselect All (Esc)"
                      onClick={() => {
                        setContextMenu(null);
                        selectedIdsRef.current = new Set();
                        setSelectedIds(new Set());
                        selectedViewportIdRef.current = null;
                        setSelectedViewportId(null);
                      }}
                    />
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
                {isolatedHiddenIds.size > 0 && (
                  <CtxItem
                    label={`End Isolation (${isolatedHiddenIds.size} hidden)`}
                    onClick={() => {
                      setContextMenu(null);
                      startCommand('UNISOLATEOBJECTS');
                    }}
                  />
                )}
                {!isModelSpace &&
                  activeLayout &&
                  (() => {
                    const vpTarget =
                      activeLayout.viewports.find(
                        (v) => v.id === (contextViewportId || activeViewportId || selectedViewportId)
                      ) || null;
                    if (!vpTarget) return null;
                    const inThisVp = activeViewportId === vpTarget.id;
                    const isMax = maximizedViewportId === vpTarget.id;
                    return (
                      <>
                        <div className="my-1 border-t border-[#1b3456]" />
                        <div className="px-2.5 py-0.5 text-[10px] font-semibold text-[#f59e0b] truncate">
                          Viewport: {vpTarget.name || 'Viewport'} ({formatViewportScaleLabel(vpTarget.modelScale)})
                        </div>
                        <CtxItem
                          label={inThisVp ? 'Exit to Paper Space (PSPACE)' : 'Activate Viewport (MSPACE)'}
                          onClick={() => {
                            setContextMenu(null);
                            if (inThisVp) {
                              startCommand('PSPACE');
                            } else {
                              activeViewportIdRef.current = vpTarget.id;
                              selectedViewportIdRef.current = null;
                              setSelectedViewportId(null);
                              setSelectedIds(new Set());
                              setActiveViewportId(vpTarget.id);
                            }
                          }}
                        />
                        <CtxItem
                          label={isMax ? 'Restore Viewport (VPMIN)' : 'Maximize Viewport (VPMAX)'}
                          onClick={() => {
                            setContextMenu(null);
                            if (isMax) {
                              startCommand('VPMIN');
                            } else {
                              maximizeViewportById(vpTarget.id);
                            }
                          }}
                        />
                        <CtxItem
                          label={vpTarget.locked ? 'Display Locked: Yes (Unlock)' : 'Display Locked: No (Lock)'}
                          onClick={() => {
                            setContextMenu(null);
                            updateDocument(
                              (prev) => ({
                                ...prev,
                                layouts: prev.layouts.map((l) =>
                                  l.id === activeLayout.id
                                    ? {
                                        ...l,
                                        viewports: l.viewports.map((v) =>
                                          v.id === vpTarget.id ? { ...v, locked: !v.locked } : v
                                        ),
                                      }
                                    : l
                                ),
                              }),
                              true
                            );
                          }}
                        />
                        <CtxItem
                          label={vpTarget.on === false ? 'Display: Off (Turn On)' : 'Display: On (Turn Off)'}
                          onClick={() => {
                            setContextMenu(null);
                            updateDocument(
                              (prev) => ({
                                ...prev,
                                layouts: prev.layouts.map((l) =>
                                  l.id === activeLayout.id
                                    ? {
                                        ...l,
                                        viewports: l.viewports.map((v) =>
                                          v.id === vpTarget.id ? { ...v, on: v.on === false } : v
                                        ),
                                      }
                                    : l
                                ),
                              }),
                              true
                            );
                          }}
                        />
                        {!vpTarget.locked && (
                          <div className="px-2 py-1 flex items-center gap-1 flex-wrap">
                            {getDocumentViewportScales(doc.viewportScaleList).slice(0, 5).map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                  setContextMenu(null);
                                  updateDocument(
                                    (prev) => ({
                                      ...prev,
                                      layouts: prev.layouts.map((l) =>
                                        l.id === activeLayout.id
                                          ? {
                                              ...l,
                                              viewports: l.viewports.map((v) =>
                                                v.id === vpTarget.id
                                                  ? {
                                                      ...v,
                                                      modelScale: opt.modelScale,
                                                      annoScaleRatio: Math.round(1 / opt.modelScale),
                                                    }
                                                  : v
                                              ),
                                            }
                                          : l
                                      ),
                                    }),
                                    true
                                  );
                                }}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono-cad border ${
                                  Math.abs(vpTarget.modelScale - opt.modelScale) < 1e-6
                                    ? 'bg-[#38bdf8]/25 border-[#38bdf8] text-[#7dd3fc]'
                                    : 'bg-[#0a1728] border-[#1b3456] text-[#cbd5e1] hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                        <CtxItem
                          label="Viewport Properties"
                          onClick={() => {
                            setContextMenu(null);
                            if (activeViewportIdRef.current) {
                              startCommand('PSPACE');
                            }
                            selectedViewportIdRef.current = vpTarget.id;
                            setSelectedViewportId(vpTarget.id);
                            setSelectedIds(new Set());
                            setRightTab('properties');
                            setShowRightPanels(true);
                            openSeparatePanel('panel_properties');
                          }}
                        />
                      </>
                    );
                  })()}
                <div className="my-1 border-t border-[#1b3456]" />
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
                    openSeparatePanel('panel_properties');
                  }}
                />
                <StudioUniversalContextExtras
                  visible={Boolean(contextMenu)}
                  activeCommandId={activeCommand?.id || null}
                  lastCommandId={lastCommandId}
                  recentCommands={recentCommands}
                  selectedCount={selectedIds.size}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  canCloseChain={Boolean(
                    activeCommand &&
                      ['LINE', 'PLINE', '3DPOLY', 'SOLID', 'MLINE', 'SPLINE', 'BOUNDARY', 'WIPEOUT'].includes(
                        activeCommand.id
                      ) &&
                      activeCommand.points.length >= 2
                  )}
                  gridOn={Boolean(doc.settings.grid)}
                  orthoOn={Boolean(doc.settings.ortho)}
                  polarOn={Boolean(doc.settings.polar)}
                  osnapOn={Boolean(doc.settings.osnap)}
                  onClose={() => setContextMenu(null)}
                  onRunCommand={(cmd) => startCommand(cmd)}
                  onFinishCommand={() => finishMultiPointCommand(false)}
                  onCloseChain={() => finishMultiPointCommand(true)}
                  onCancelCommand={() => setActiveCommand(null)}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onToggleSetting={handleToggleStudioDraftingSetting}
                  onApplyDrawOrder={(mode) => studioToolbarActions.onApplyDrawOrder?.(mode)}
                  onOpenOptions={() => setActiveModal('settings')}
                  onOpenProperties={() => {
                    setRightTab('properties');
                    setShowRightPanels(true);
                    openSeparatePanel('panel_properties');
                  }}
                />
              </div>
            )}

            {/* Layout Tab Context Menu */}
            {layoutContextMenu &&
              (() => {
                const ctxLay = doc.layouts.find((l) => l.id === layoutContextMenu.layoutId);
                if (!ctxLay) return null;
                const paperLayoutsCount = doc.layouts.filter((l) => !l.isModel).length;
                return (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{
                      left: Math.min(layoutContextMenu.x, window.innerWidth - 200),
                      top: Math.max(8, layoutContextMenu.y - 210),
                    }}
                    className="fixed z-50 w-48 bg-[#0e2036] border border-[#23416b] rounded shadow-2xl py-1 text-xs cad-anim-menu-up"
                  >
                    <CtxItem
                      label="New Layout"
                      onClick={() => {
                        setLayoutContextMenu(null);
                        createNewPaperLayout();
                      }}
                    />
                    {!ctxLay.isModel && (
                      <>
                        <CtxItem
                          label="Duplicate Layout"
                          onClick={() => {
                            setLayoutContextMenu(null);
                            const dupName = `${ctxLay.name} (2)`;
                            const dupLayout: LayoutTab = {
                              ...ctxLay,
                              id: createId('lay'),
                              name: dupName,
                              viewports: ctxLay.viewports.map((vp) => ({ ...vp, id: createId('vp') })),
                              paperEntities: (ctxLay.paperEntities || []).map((pe) => ({
                                ...pe,
                                id: createId(pe.type),
                              })),
                            };
                            const nextDoc: DrawingDocument = {
                              ...docRef.current,
                              layouts: [...docRef.current.layouts, dupLayout],
                            };
                            docRef.current = nextDoc;
                            setIsDirty(true);
                            switchLayout(dupLayout.id, nextDoc);
                            appendLog(`Duplicated layout "${ctxLay.name}" as "${dupName}".`, 'info');
                          }}
                        />
                        <CtxItem
                          label="Rename Layout"
                          onClick={() => {
                            setLayoutContextMenu(null);
                            setEditingLayoutId(ctxLay.id);
                            setEditingLayoutName(ctxLay.name);
                          }}
                        />
                        <CtxItem
                          label="New Viewport (MVIEW)"
                          onClick={() => {
                            setLayoutContextMenu(null);
                            if (docRef.current.activeLayoutId !== ctxLay.id) {
                              switchLayout(ctxLay.id);
                            }
                            startCommand('MVIEW');
                          }}
                        />
                        <CtxItem
                          label="Multi-Viewport Builder (VPORTS)..."
                          onClick={() => {
                            setLayoutContextMenu(null);
                            if (docRef.current.activeLayoutId !== ctxLay.id) {
                              switchLayout(ctxLay.id);
                            }
                            setActiveModal('multi_viewport');
                          }}
                        />
                        <CtxItem
                          label="Page Setup / Print..."
                          onClick={() => {
                            setLayoutContextMenu(null);
                            if (docRef.current.activeLayoutId !== ctxLay.id) {
                              switchLayout(ctxLay.id);
                            }
                            setActiveModal('print');
                          }}
                        />
                        {paperLayoutsCount > 1 && (
                          <>
                            <div className="my-1 border-t border-[#1b3456]" />
                            <CtxItem
                              label="Delete Layout"
                              danger
                              onClick={() => {
                                setLayoutContextMenu(null);
                                const remaining = docRef.current.layouts.filter((l) => l.id !== ctxLay.id);
                                const nextActiveId =
                                  docRef.current.activeLayoutId === ctxLay.id
                                    ? remaining[0]?.id || 'model'
                                    : docRef.current.activeLayoutId;
                                const nextDoc: DrawingDocument = {
                                  ...docRef.current,
                                  layouts: remaining,
                                };
                                docRef.current = nextDoc;
                                setIsDirty(true);
                                switchLayout(nextActiveId, nextDoc);
                                appendLog(`Deleted layout "${ctxLay.name}".`, 'info');
                              }}
                            />
                          </>
                        )}
                      </>
                    )}
                  </div>
                );
              })()}
              </div>
            )}

            {moduleMode !== '2d' && (
              <div
                className={`flex-1 relative overflow-hidden min-w-0 min-h-0 ${
                  moduleMode === 'split' ? 'border-t sm:border-t-0 sm:border-l border-[#1b3456]' : ''
                }`}
              >
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 bg-[#081323]">
                      Loading 3D viewport...
                    </div>
                  }
                >
                <Viewport3D
                  doc={doc}
                  selectedSolidIds={selectedSolidIds}
                  onSelectSolids={setSelectedSolidIds}
                  onUpdateSolidTransform={(id, position, rotation, scale) => {
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        solids3d: (prev.solids3d || []).map((s) =>
                          s.id === id && !s.locked ? { ...s, position, rotation, scale } : s
                        ),
                      }),
                      true
                    );
                  }}
                  transformMode={transform3dMode}
                  onTransformModeChange={setTransform3dMode}
                  visualStyle3d={doc.settings.visualStyle3d || 'realistic'}
                  onVisualStyle3dChange={(style) =>
                    updateDocument(
                      (prev) => ({ ...prev, settings: { ...prev.settings, visualStyle3d: style } }),
                      false
                    )
                  }
                  projection3d={doc.settings.projection3d || 'perspective'}
                  onProjection3dChange={(proj) =>
                    updateDocument(
                      (prev) => ({ ...prev, settings: { ...prev.settings, projection3d: proj } }),
                      false
                    )
                  }
                  show2dUnderlay={doc.settings.show2dUnderlayIn3d !== false}
                  onToggle2dUnderlay={() =>
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          show2dUnderlayIn3d: prev.settings.show2dUnderlayIn3d === false,
                        },
                      }),
                      false
                    )
                  }
                  showEdges={doc.settings.show3dEdges !== false}
                  onToggleEdges={() =>
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          show3dEdges: prev.settings.show3dEdges === false,
                        },
                      }),
                      false
                    )
                  }
                  sectionPlane={
                    doc.settings.sectionPlane3d || { enabled: false, axis: 'z', offset: 0, flipped: false }
                  }
                  onSectionPlaneChange={(sec) =>
                    updateDocument(
                      (prev) => ({ ...prev, settings: { ...prev.settings, sectionPlane3d: sec } }),
                      false
                    )
                  }
                  viewPresetRequest={view3dPresetRequest}
                  continuousOrbit={Boolean(anipathState?.active && anipathState.mode === '3d' && !anipathState.paused)}
                  onContinuousOrbitChange={(orbiting) => {
                    if (!orbiting && anipathStateRef.current?.mode === '3d') {
                      stopAnipath();
                    }
                  }}
                  onRunCommand={(cmd) => startCommand(cmd)}
                  isSplitPane={moduleMode === 'split'}
                  isWorld3dWorkspace={workspacePreset === 'world3d' || workspaceSystem.activeWorkspaceId === 'world3d'}
                  onSwitchModuleMode={changeModuleMode}
                  onSelectVisualStyle2d={(visualStyle) =>
                    updateDocument(
                      (prev) => ({ ...prev, settings: { ...prev.settings, visualStyle } }),
                      false
                    )
                  }
                  onToggleViewCube={() =>
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          viewCubeVisible: prev.settings.viewCubeVisible === false,
                        },
                      }),
                      false
                    )
                  }
                  onToggleNavBar={() =>
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          navBarVisible: prev.settings.navBarVisible === false,
                        },
                      }),
                      false
                    )
                  }
                  onOpenMultiViewport={() => setActiveModal('multi_viewport')}
                  onOpenNamedViews={() => openSystemModal('view')}
                  onOpenVisualStyles={() => openSystemModal('visualstyles')}
                  onSetWcsWorld={() =>
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          ucsOrigin: { x: 0, y: 0 },
                          ucsAngle: 0,
                          viewRotationDeg: 0,
                        },
                      }),
                      false
                    )
                  }
                  onRotateUcs={(deltaDeg) =>
                    updateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          ucsAngle: (((prev.settings.ucsAngle || 0) + deltaDeg) % 360 + 360) % 360,
                        },
                      }),
                      false
                    )
                  }
                />
                </Suspense>
              </div>
            )}
          </div>

          {/* Model / Layout1 / Layout2 Tabs */}
          {uiShell === 'studio' && !cleanScreen && (
            <StudioModelLayoutBar
              layouts={doc.layouts}
              activeLayoutId={doc.activeLayoutId}
              onSwitchLayout={(layId) => switchLayout(layId)}
              onCreateLayout={createNewPaperLayout}
            />
          )}
          {uiShell === 'classic' && showLayoutTabs && !cleanScreen && (
          <div className="flex items-center justify-between px-2 h-6 bg-[#081323] border-t border-[#1b3456] text-[11px] shrink-0">
            <div
              ref={layoutTabsScrollRef}
              className="relative flex items-center gap-0.5 overflow-x-auto cad-scroll"
            >
              {layoutTabIndicator && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 left-0 h-[2px] bg-[#38bdf8] transition-[transform,width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] z-10"
                  style={{
                    width: `${layoutTabIndicator.width}px`,
                    transform: `translate3d(${layoutTabIndicator.left}px, 0, 0)`,
                  }}
                />
              )}
              {doc.layouts.map((lay) => {
                const active = lay.id === doc.activeLayoutId;
                if (editingLayoutId === lay.id && !lay.isModel) {
                  return (
                    <input
                      key={lay.id}
                      autoFocus
                      value={editingLayoutName}
                      onChange={(e) => setEditingLayoutName(e.target.value)}
                      onFocus={(e) => e.currentTarget.select()}
                      onBlur={() => {
                        const trimmed = editingLayoutName.trim();
                        if (trimmed) {
                          updateDocument(
                            (prev) => ({
                              ...prev,
                              layouts: prev.layouts.map((l) => (l.id === lay.id ? { ...l, name: trimmed } : l)),
                            }),
                            true
                          );
                        }
                        setEditingLayoutId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          (e.currentTarget as HTMLInputElement).blur();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setEditingLayoutId(null);
                        }
                      }}
                      className="w-24 h-5 px-1.5 bg-[#071120] border border-[#38bdf8] rounded-t text-[11px] text-white focus:outline-none"
                    />
                  );
                }
                const isDropOverLay = dragOverLayoutTabId === lay.id && dragLayoutTabId !== lay.id;
                return (
                  <button
                    key={lay.id}
                    ref={(el) => {
                      layoutTabBtnRefs.current[lay.id] = el;
                    }}
                    type="button"
                    draggable={!uiArch.lockUi}
                    onDragStart={(e) => {
                      if (uiArch.lockUi) return;
                      setDragLayoutTabId(lay.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', lay.id);
                    }}
                    onDragOver={(e) => {
                      if (uiArch.lockUi || !dragLayoutTabId || dragLayoutTabId === lay.id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverLayoutTabId !== lay.id) setDragOverLayoutTabId(lay.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverLayoutTabId === lay.id) setDragOverLayoutTabId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragLayoutTabId && dragLayoutTabId !== lay.id && !uiArch.lockUi) {
                        updateDocument(
                          (prev) => {
                            const fromIdx = prev.layouts.findIndex((l) => l.id === dragLayoutTabId);
                            const toIdx = prev.layouts.findIndex((l) => l.id === lay.id);
                            return { ...prev, layouts: reorderArray(prev.layouts, fromIdx, toIdx) };
                          },
                          false
                        );
                      }
                      setDragLayoutTabId(null);
                      setDragOverLayoutTabId(null);
                    }}
                    onDragEnd={() => {
                      setDragLayoutTabId(null);
                      setDragOverLayoutTabId(null);
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setLayoutContextMenu(null);
                      switchLayout(lay.id);
                    }}
                    onDoubleClick={() => {
                      if (!lay.isModel) {
                        setEditingLayoutId(lay.id);
                        setEditingLayoutName(lay.name);
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setLayoutContextMenu({ x: e.clientX, y: e.clientY, layoutId: lay.id });
                    }}
                    title={
                      lay.isModel
                        ? `Model Space (right-click for layout options${uiArch.lockUi ? '' : ', drag to reorder'})`
                        : `${lay.name} · ${lay.paperSize} ${lay.orientation} (double-click to rename, drag to reorder)`
                    }
                    className={`px-3 h-5 rounded-t text-[11px] font-medium transition-all duration-200 whitespace-nowrap ${
                      dragLayoutTabId === lay.id ? 'opacity-50' : ''
                    } ${
                      isDropOverLay
                        ? 'bg-[#132844] text-white border-l-2 border-l-[#38bdf8]'
                        : active
                          ? 'bg-[#132844] text-[#38bdf8]'
                          : 'text-[#94a3b8] hover:text-white hover:bg-[#0e2036]'
                    }`}
                  >
                    {lay.name}
                  </button>
                );
              })}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.currentTarget.blur();
                  createNewPaperLayout();
                }}
                title="Create New Paper Space Layout"
                aria-label="New Layout"
                className="w-5 h-5 flex items-center justify-center rounded-t text-[#94a3b8] hover:text-[#38bdf8] hover:bg-[#0e2036]"
              >
                <Plus size={12} />
              </button>
            </div>
            <div className="text-[10px] text-[#64748b] hidden sm:block whitespace-nowrap ml-2">
              {isModelSpace
                ? `Model Space · ${doc.entities.length.toLocaleString()} objects${
                    doc.entities.length >= 5000 ? ' · Spatial LOD' : ''
                  } · Units: ${doc.settings.units}`
                : activeViewportId
                  ? `Paper Space · ${activeLayout?.name} · VP Active (MSPACE)`
                  : `Paper Space · ${activeLayout?.name} · ${activeLayout?.paperSize} ${activeLayout?.orientation} (${activeLayout?.viewports.length || 0} VP)`}
            </div>
          </div>
          )}
          {uiShell === 'classic' && resolvedPlatform !== 'phone' && !cleanScreen && workspaceMode !== 'fastview' &&
            getOrderedToolbarIds(toolbarConfig, 'bottom', true).map((id) => (
              <HorizontalToolbarStrip
                key={`bottom_${id}`}
                toolbarId={id}
                config={toolbarConfig[id]}
                tools={TOOLBAR_MASTER_TOOLS[id]}
                activeCommand={activeCommand?.id || null}
                onSelectCommand={startCommand}
                onOpenCustomize={openCustomizeToolbar}
                onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                dockSide="bottom"
                onStartDragToolbar={startToolbarDrag}
                locked={uiArch.lockUi}
              />
            ))}
        </div>

        {/* RIGHT-SIDE CUSTOMIZABLE VERTICAL TOOLBARS (Desktop & Tablet in CAD Edit Mode) */}
        {uiShell === 'classic' && resolvedPlatform !== 'phone' && !cleanScreen && workspaceMode !== 'fastview' && (
          <div className="flex shrink-0">
            {getOrderedToolbarIds(toolbarConfig, 'right', true).map((id) => (
              <VerticalToolbarColumn
                key={id}
                toolbarId={id}
                title={toolbarConfig[id].title}
                tools={TOOLBAR_MASTER_TOOLS[id]}
                config={toolbarConfig[id]}
                activeCommand={activeCommand?.id || null}
                onSelectCommand={startCommand}
                side="right"
                compactTouch={resolvedPlatform === 'tablet'}
                onOpenCustomize={openCustomizeToolbar}
                onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                onStartDragToolbar={startToolbarDrag}
                locked={uiArch.lockUi}
              />
            ))}
          </div>
        )}

        {/* FAR-RIGHT VERTICAL STRIP (QuickCalc / External References) — hidden by default, user can enable via General menu */}
        {uiShell === 'classic' &&
          resolvedPlatform !== 'phone' &&
          !cleanScreen &&
          showCivilEdgeStrips &&
          (workspacePreset === 'world3d' || workspaceSystem.activeWorkspaceId === 'world3d') && (
            <Civil3DRightEdgeStrip
              onOpenPanelTab={(tab) => {
                setPanelDockConfig((prev) => ({ ...prev, visible: true, collapsed: false, activeTab: tab }));
                openSeparatePanelForTab(tab);
              }}
              onOpenQuickCalc={() => openSystemModal('quickcalc')}
            />
          )}

        {/* FLOATING TOOLBAR WINDOWS */}
        {uiShell === 'classic' && resolvedPlatform !== 'phone' && !cleanScreen && workspaceMode !== 'fastview' &&
          ALL_TOOLBAR_IDS
            .filter((id) => toolbarConfig[id].visible && toolbarConfig[id].dock === 'floating')
            .map((id) => (
              <FloatingToolbarWindow
                key={`float_${id}`}
                toolbarId={id}
                config={toolbarConfig[id]}
                tools={TOOLBAR_MASTER_TOOLS[id]}
                activeCommand={activeCommand?.id || null}
                onSelectCommand={startCommand}
                onOpenCustomize={openCustomizeToolbar}
                onUpdateConfig={(next) => updateSingleToolbarConfig(id, next)}
                onStartDragToolbar={startToolbarDrag}
                locked={uiArch.lockUi}
              />
            ))}

        {/* LIVE DOCK DROP ZONE OVERLAYS */}
        {activeDockDrag && (
          <div className="pointer-events-none absolute inset-0 z-40">
            {activeDockDrag.kind !== 'command_line' && (
              <>
                <div
                  className={`absolute left-1 top-1 bottom-1 w-14 rounded border-2 border-dashed flex items-center justify-center transition-colors ${
                    activeDockDrag.targetDock === 'left'
                      ? 'border-[#38bdf8] bg-[#38bdf8]/22 text-white'
                      : 'border-[#38bdf8]/35 bg-[#38bdf8]/6 text-[#7dd3fc]/70'
                  }`}
                >
                  <span className="-rotate-90 text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap">
                    Dock Left
                  </span>
                </div>
                <div
                  className={`absolute right-1 top-1 bottom-1 w-14 rounded border-2 border-dashed flex items-center justify-center transition-colors ${
                    activeDockDrag.targetDock === 'right'
                      ? 'border-[#38bdf8] bg-[#38bdf8]/22 text-white'
                      : 'border-[#38bdf8]/35 bg-[#38bdf8]/6 text-[#7dd3fc]/70'
                  }`}
                >
                  <span className="rotate-90 text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap">
                    Dock Right
                  </span>
                </div>
              </>
            )}
            {(activeDockDrag.kind === 'toolbar' || activeDockDrag.kind === 'command_line') && (
              <>
                <div
                  className={`absolute left-16 right-16 top-1 h-10 rounded border-2 border-dashed flex items-center justify-center transition-colors ${
                    activeDockDrag.targetDock === 'top'
                      ? 'border-[#38bdf8] bg-[#38bdf8]/22 text-white'
                      : 'border-[#38bdf8]/35 bg-[#38bdf8]/6 text-[#7dd3fc]/70'
                  }`}
                >
                  <span className="text-[10px] font-semibold tracking-wider uppercase">Dock Top</span>
                </div>
                <div
                  className={`absolute left-16 right-16 bottom-1 h-10 rounded border-2 border-dashed flex items-center justify-center transition-colors ${
                    activeDockDrag.targetDock === 'bottom'
                      ? 'border-[#38bdf8] bg-[#38bdf8]/22 text-white'
                      : 'border-[#38bdf8]/35 bg-[#38bdf8]/6 text-[#7dd3fc]/70'
                  }`}
                >
                  <span className="text-[10px] font-semibold tracking-wider uppercase">Dock Bottom</span>
                </div>
              </>
            )}
            <div
              style={{
                left: activeDockDrag.pointerX + 14,
                top: activeDockDrag.pointerY + 14,
              }}
              className="fixed z-50 px-2.5 py-1 rounded bg-[#081323]/95 border border-[#38bdf8] text-[11px] font-medium text-white shadow-xl"
            >
              {activeDockDrag.label} —{' '}
              <span className="text-[#38bdf8] font-semibold">
                {activeDockDrag.targetDock === 'floating'
                  ? 'Release to Float'
                  : `Dock ${activeDockDrag.targetDock.toUpperCase()}`}
              </span>
            </div>
          </div>
        )}

        {/* UNIFIED SEPARATE PANELS RIGHT DOCK LANE & FLOATING WINDOWS (Studio toolbars+panels, Classic panels-only) */}
        {(uiShell === 'studio' || (resolvedPlatform !== 'phone' && !cleanScreen)) && (
          <>
            <StudioRightDockLane
              layout={studioDockLayout}
              toolbarActions={studioToolbarActions}
              panelCtx={studioPanelCtx}
              handlers={studioDockHandlers}
              activeDrag={studioDockDrag}
              activePanelStripDrag={panelStripDrag}
              activeAutoHide={activeAutoHide}
              selectedRightPanelId={selectedRightPanelId}
              rightAutoHideMode={rightAutoHideMode}
              panelsOnly={uiShell === 'classic'}
            />
            <StudioFloatingLayer
              layout={studioDockLayout}
              toolbarActions={studioToolbarActions}
              panelCtx={studioPanelCtx}
              handlers={studioDockHandlers}
              activeDrag={studioDockDrag}
              activePanelStripDrag={panelStripDrag}
              activeAutoHide={activeAutoHide}
              selectedRightPanelId={selectedRightPanelId}
              rightAutoHideMode={rightAutoHideMode}
              panelsOnly={uiShell === 'classic'}
            />
          </>
        )}
      </div>

      {/* CAD MASTER STUDIO BOTTOM DOCK, STATUS BAR & MODALS */}
      {uiShell === 'studio' && (
        <>
          <StudioBottomDockLane
            layout={studioDockLayout}
            toolbarActions={studioToolbarActions}
            panelCtx={studioPanelCtx}
            handlers={studioDockHandlers}
            activeDrag={studioDockDrag}
            activePanelStripDrag={panelStripDrag}
            activeAutoHide={activeAutoHide}
            selectedRightPanelId={selectedRightPanelId}
            rightAutoHideMode={rightAutoHideMode}
          />

          <StudioStatusBar
            doc={doc}
            isModelSpace={isModelSpace}
            activeLayoutName={activeLayout?.name || 'Sheet'}
            selectedCount={selectedIds.size}
            activePrompt={activePromptInfo.prompt}
            activeCommandId={activeCommand?.id || null}
            isMovingVertex={Boolean(gripDragRef.current?.active)}
            coordRef={coordReadoutRef}
            dockLayout={studioDockLayout}
            selectionTypeFilter={selectionTypeFilter}
            onChangeSelectionTypeFilter={(f) => {
              selectionTypeFilterRef.current = f;
              setSelectionTypeFilter(f);
            }}
            onIsolateSelectedLayers={() => startCommand('LAYISO')}
            onRestoreIsolatedLayers={() => startCommand('LAYUNISO')}
            onSelectAllVisible={() => {
              const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
              const next = new Set(selectable.map((e) => e.id));
              selectedIdsRef.current = next;
              setSelectedIds(next);
              appendLog(`Selected ${next.size} visible object(s).`, 'info');
            }}
            onInvertSelection={() => {
              const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
              const cur = selectedIdsRef.current;
              const next = new Set<string>();
              for (const ent of selectable) {
                if (!cur.has(ent.id)) next.add(ent.id);
              }
              selectedIdsRef.current = next;
              setSelectedIds(next);
              appendLog(`Inverted selection: ${next.size} object(s) selected.`, 'info');
            }}
            onChangeUnits={(u, scaleGeometry) =>
              handleApplyUnitSystem({
                targetUnit: u,
                scaleGeometry,
                scaleAnnotationStyles: scaleGeometry,
                rescaleGridAndSnap: scaleGeometry,
                settingsPatch: { units: u },
              })
            }
            onToggleSetting={(key) => {
              updateDocument((prev) => {
                const nextVal =
                  key === 'selectionCycling' || key === 'hoverTooltipEnabled'
                    ? prev.settings[key] === false
                    : !prev.settings[key];
                if (key === 'hoverTooltipEnabled' && !nextVal) {
                  lastHoverTooltipIdRef.current = null;
                  setHoverTooltip(null);
                }
                return {
                  ...prev,
                  settings: { ...prev.settings, [key]: nextVal },
                };
              }, false);
            }}
            onSelectActiveLayer={(layerId) =>
              updateDocument((prev) => ({ ...prev, activeLayerId: layerId }), false)
            }
            onToggleSpace={() => {
              if (isModelSpace) {
                const firstPaper = doc.layouts.find((l) => !l.isModel);
                if (firstPaper) switchLayout(firstPaper.id);
                else createNewPaperLayout();
              } else {
                const modelLay = doc.layouts.find((l) => l.isModel);
                if (modelLay) switchLayout(modelLay.id);
              }
            }}
            onZoomExtents={() => startCommand('ZOOM_EXTENTS')}
            onCancelCommand={() => {
              if (gripDragRef.current?.active) {
                const snapDoc = gripDragRef.current.snapshotDoc;
                gripDragRef.current = null;
                setDoc(snapDoc);
                scheduleCanvasRender();
                return;
              }
              setActiveCommand(null);
              scheduleCanvasRender();
            }}
            onToggleDockItem={handleToggleStudioDockItem}
            onApplyPreset={handleApplyStudioPreset}
            onResetLayout={handleResetStudioDockLayout}
            onOpenLayouts={() => setStudioLayoutsOpen(true)}
            undoHistoryCounts={undoStack.map((d) => d.entities.length)}
            redoHistoryCounts={redoStack.map((d) => d.entities.length)}
            historyTimeline={buildUnifiedHistoryTimeline(
              doc.entities.length,
              undoStack,
              redoStack,
              doc.entities.length >= 2000 ? deltaUndoByTabRef.current.get(activeTabId) : null
            )}
            onJumpHistory={handleJumpHistory}
          />

          <StudioPaletteModal
            open={studioPaletteOpen}
            onClose={() => setStudioPaletteOpen(false)}
            onExecuteCommand={startCommand}
            onChangeWorkspace={handleChangeStudioWorkspace}
            onChangeTheme={handleChangeThemePref}
            onOpenCivilStudio={(tab) => setCivilStudioTab(tab)}
            onOpenPlanProfileSplit={() => setPlanProfileSplitOpen(true)}
            onOpenRailTool={(tab) => setStudioRailToolModal(tab)}
            onOpenPlatformHub={(t) => setStudioPlatformHubTab(t)}
            onOpenCollab={() => setStudioCollabOpen(true)}
            onFileAction={(action) => {
              if (action === 'new') createNewDwgTab();
              else if (action === 'open') startCommand('OPEN');
              else if (action === 'save') startCommand('SAVE');
              else if (action === 'save_cmd') void saveDocumentAs('cmd', doc.metadata.filename);
              else if (action === 'save_as') setSaveFileDialogMode('save_as');
              else if (action === 'export_dxf') handleExportDxf();
              else if (action === 'export_dwg_server') void handleExportNativeDwg();
              else if (action === 'export_svg') handleExportSvg();
              else if (action === 'export_pdf' || action === 'plot') setActiveModal('print');
            }}
            onToggleClassicShell={() => handleChangeUiShell('classic')}
            onToggleDockItem={handleToggleStudioDockItem}
            onApplyLayoutPreset={handleApplyStudioPreset}
            onResetDockLayout={handleResetStudioDockLayout}
            onOpenPhase1Viewer={() => setViewerOnlyMode(true)}
            onSelectAllVisible={() => {
              const next = computeSelectAllIds(visibleEntities);
              selectedIdsRef.current = next;
              setSelectedIds(next);
              appendLog(`Selected ${next.size} visible object(s).`, 'info');
            }}
            onInvertSelection={() => {
              const next = computeInvertIds(visibleEntities, selectedIdsRef.current);
              selectedIdsRef.current = next;
              setSelectedIds(next);
              appendLog(`Inverted selection: ${next.size} object(s) selected.`, 'info');
            }}
            onCycleSelectionFilter={() => {
              const nextOpt = cycleSelectionFilter();
              appendLog(`Selection filter: ${nextOpt.label}.`, 'info');
            }}
          />

          <StudioCollabPanel
            open={studioCollabOpen}
            onClose={() => setStudioCollabOpen(false)}
            activeLayerId={doc.activeLayerId}
            cursorWorld={cursorWorldRef.current}
            onZoomToPoint={(pt) => {
              const container = containerRef.current;
              if (!container) return;
              const rect = container.getBoundingClientRect();
              const zoom = Math.max(0.05, cameraRef.current.zoom);
              const nextCam: ViewportCamera = {
                zoom,
                panX: rect.width / 2 - pt.x * zoom,
                panY: rect.height / 2 + pt.y * zoom,
              };
              recordCameraHistory(cameraRef.current);
              animateCameraTo(nextCam, { durationMs: 240 });
              setStudioCollabOpen(false);
            }}
            onPresenceChange={(items, uid) => {
              setCollabPresence(items);
              setCollabCurrentUid(uid ?? null);
            }}
            onCommentsChange={setCollabComments}
            onLockChange={setCollabLock}
            onStatusToast={(msg) => showSaveToast(msg, 'success')}
          />

          <StudioDimensionsModal
            open={studioDimensionsOpen}
            layout={studioDockLayout}
            onClose={() => setStudioDimensionsOpen(false)}
            onSetRailSize={(rail, px) =>
              setStudioDockLayout((prev) => setDockRailSize(prev, rail, px))
            }
            onSetItemDimensions={(id, patch) =>
              setStudioDockLayout((prev) => {
                const target = prev.items[id];
                const groupIds =
                  target?.tabGroupId
                    ? (Object.keys(prev.items) as StudioDockItemId[]).filter(
                        (k) =>
                          prev.items[k].tabGroupId === target.tabGroupId &&
                          prev.items[k].dock === target.dock
                      )
                    : undefined;
                return setDockItemDimensions(prev, id, patch, groupIds);
              })
            }
            onResetAllDimensions={() =>
              setStudioDockLayout((prev) => resetAllDockDimensions(prev))
            }
          />

          {splitterReadout && (
            <div
              role="status"
              aria-live="polite"
              style={{
                left: Math.min(window.innerWidth - 96, Math.max(8, splitterReadout.x)),
                top: Math.min(window.innerHeight - 32, Math.max(8, splitterReadout.y)),
              }}
              className="fixed z-[240] pointer-events-none px-2 py-0.5 rounded-md border border-[var(--cm-cyan)] bg-[var(--cm-surface-solid)]/95 shadow-lg font-mono-cad text-[10.5px] font-semibold tabular-nums text-[var(--cm-cyan)] whitespace-nowrap"
            >
              {splitterReadout.label}
            </div>
          )}

          <StudioPlatformHub
            open={studioPlatformHubTab !== null}
            initialTab={studioPlatformHubTab || 'performance'}
            onClose={() => setStudioPlatformHubTab(null)}
            doc={doc}
            onUpdateDocument={updateDocument}
            onExecuteCommand={startCommand}
            onStatusToast={(msg) => showSaveToast(msg, 'success')}
            onZoomToEntity={zoomToEntity}
            deltaStats={
              doc.entities.length >= 2000
                ? deltaUndoByTabRef.current.get(activeTabId)?.getStats() || {
                    undoDepth: 0,
                    redoDepth: 0,
                    storedEntityPatches: 0,
                  }
                : {
                    undoDepth: undoStack.length,
                    redoDepth: redoStack.length,
                    storedEntityPatches: undoStack.length + redoStack.length,
                  }
            }
          />

          {studioRailToolModal && (
            <Suspense
              fallback={
                <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[130] px-4 py-2 rounded-lg cm-surface-solid border border-[var(--cm-border)] text-xs text-[var(--cm-text)] shadow-lg">
                  Loading Rail Tools...
                </div>
              }
            >
            <RailToolsModal
              mode={studioRailToolModal}
              doc={doc}
              onUpdateDocument={updateDocument}
              onClose={() => setStudioRailToolModal(null)}
            />
            </Suspense>
          )}
        </>
      )}

      {/* BOTTOM COMMAND LINE & STATUS BAR */}
      {uiShell === 'classic' && (
      <CommandAndStatus
        logs={logs}
        activePrompt={activePromptInfo.prompt}
        activeCommand={activeCommand?.id || null}
        promptOptions={activePromptInfo.options}
        onSubmitInput={handleCommandLineSubmit}
        onCancelCommand={() => {
          setSelectionCycleMenu(null);
          selectionBoxRef.current = null;
          selectionLassoRef.current = null;
          selectionCycleHoverIdRef.current = null;
          selectionBoxDraggingRef.current = false;
          selectionBoxIgnoreNextMouseUpRef.current = false;
          setIsTwoClickBoxSelecting(false);
          setActiveCommand(null);
          appendLog('Command cancelled (*Cancel*).', 'info');
          scheduleCanvasRender();
        }}
        onRepeatLastCommand={() => startCommand(lastCommandId)}
        cursorWorld={cursorWorldRef.current}
        coordReadoutRef={coordReadoutRef}
        spaceBadgeLabel={isModelSpace ? 'MODEL' : activeViewportId ? 'MODEL (VP)' : 'PAPER'}
        settings={doc.settings}
        annoScaleList={doc.annoScaleList}
        onToggleSetting={(key) => {
          if (key === 'grid' && !isModelSpace && activeLayout && activeViewportIdRef.current) {
            const vpId = activeViewportIdRef.current;
            updateDocument(
              (prev) => ({
                ...prev,
                layouts: prev.layouts.map((l) =>
                  l.id === activeLayout.id
                    ? {
                        ...l,
                        viewports: l.viewports.map((v) =>
                          v.id === vpId
                            ? { ...v, showGrid: !(v.showGrid ?? prev.settings.grid) }
                            : v
                        ),
                      }
                    : l
                ),
              }),
              false
            );
            return;
          }
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, [key]: !prev.settings[key] },
            }),
            false
          );
        }}
        onUpdateSettings={(patch) =>
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, ...patch },
            }),
            false
          )
        }
        onToggleOsnapMode={(mode) =>
          updateDocument(
            (prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                osnapModes: {
                  ...prev.settings.osnapModes,
                  [mode]: !prev.settings.osnapModes?.[mode],
                },
              },
            }),
            false
          )
        }
        onSetAllOsnapModes={(enabled) =>
          updateDocument(
            (prev) => ({
              ...prev,
              settings: {
                ...prev.settings,
                osnap: enabled ? true : prev.settings.osnap,
                osnapModes: {
                  endpoint: enabled,
                  midpoint: enabled,
                  center: enabled,
                  node: enabled,
                  quadrant: enabled,
                  intersection: enabled,
                  perpendicular: enabled,
                  tangent: enabled,
                  nearest: enabled,
                  extension: enabled,
                  parallel: enabled,
                },
              },
            }),
            false
          )
        }
        onExecuteCommand={(cmd) => startCommand(cmd)}
        quickPropsEnabled={quickPropsEnabled}
        onToggleQuickProps={() => {
          setSpotObjectDismissedSig('');
          toggleQuickProps();
        }}
        isModelSpace={isModelSpace || Boolean(activeViewportId)}
        onToggleModelPaper={() => {
          if (!isModelSpace && activeLayout && activeLayout.viewports.length > 0) {
            if (activeViewportIdRef.current) {
              startCommand('PSPACE');
            } else {
              startCommand('MSPACE');
            }
            return;
          }
          const nextId = isModelSpace ? (doc.layouts.find((l) => !l.isModel)?.id || 'layout1') : 'model';
          switchLayout(nextId);
        }}
        inPaperLayout={!isModelSpace}
        activePaperViewport={
          !isModelSpace && activeLayout
            ? activeLayout.viewports.find(
                (v) => v.id === (activeViewportId || selectedViewportId)
              ) ||
              (activeLayout.viewports.length === 1 ? activeLayout.viewports[0] : null)
            : null
        }
        isViewportMaximized={Boolean(maximizedViewportId)}
        viewportScaleList={doc.viewportScaleList}
        onChangeViewportScale={(nextScale) => {
          if (!activeLayout) return;
          const targetVp =
            activeLayout.viewports.find(
              (v) => v.id === (activeViewportIdRef.current || selectedViewportIdRef.current)
            ) || (activeLayout.viewports.length === 1 ? activeLayout.viewports[0] : null);
          if (!targetVp) return;
          if (targetVp.locked) {
            appendLog(`VP Scale: "${targetVp.name || 'Viewport'}" is locked. Unlock to change scale.`, 'error');
            return;
          }
          const ratio = Math.round(1 / Math.max(1e-6, nextScale));
          updateDocument(
            (prev) => ({
              ...prev,
              layouts: prev.layouts.map((l) =>
                l.id === activeLayout.id
                  ? {
                      ...l,
                      titleBlock:
                        l.viewports[0]?.id === targetVp.id
                          ? { ...l.titleBlock, scaleLabel: formatViewportScaleLabel(nextScale) }
                          : l.titleBlock,
                      viewports: l.viewports.map((v) =>
                        v.id === targetVp.id
                          ? { ...v, modelScale: nextScale, annoScaleRatio: ratio }
                          : v
                      ),
                    }
                  : l
              ),
            }),
            true
          );
          appendLog(
            `Viewport "${targetVp.name || 'Viewport'}" scale set to ${formatViewportScaleLabel(nextScale)}.`,
            'info'
          );
        }}
        onToggleViewportLock={() => {
          if (!activeLayout) return;
          const targetVp =
            activeLayout.viewports.find(
              (v) => v.id === (activeViewportIdRef.current || selectedViewportIdRef.current)
            ) || (activeLayout.viewports.length === 1 ? activeLayout.viewports[0] : null);
          if (!targetVp) return;
          const nextLocked = !targetVp.locked;
          updateDocument(
            (prev) => ({
              ...prev,
              layouts: prev.layouts.map((l) =>
                l.id === activeLayout.id
                  ? {
                      ...l,
                      viewports: l.viewports.map((v) =>
                        v.id === targetVp.id ? { ...v, locked: nextLocked } : v
                      ),
                    }
                  : l
              ),
            }),
            true
          );
          appendLog(`VPLOCK: "${targetVp.name || 'Viewport'}" ${nextLocked ? 'locked' : 'unlocked'}.`, 'info');
        }}
        onToggleViewportMaximize={() => {
          if (maximizedViewportIdRef.current) {
            startCommand('VPMIN');
          } else {
            const targetVp =
              activeLayout?.viewports.find(
                (v) => v.id === (activeViewportIdRef.current || selectedViewportIdRef.current)
              ) || activeLayout?.viewports[0];
            if (targetVp) maximizeViewportById(targetVp.id);
          }
        }}
        zoom={camera.zoom}
        onOpenSettings={() => setActiveModal('settings')}
        onOpenUnits={() => setActiveModal('units')}
        compact={resolvedPlatform === 'phone'}
        directTypeEnabled={!activeModal && !systemModalState && !leaderEditorState && !spotTextEdit && !textModalPrompt && !arrayModalOpen && !findBarOpen}
        multiSelectMode={multiSelectMode}
        selectedCount={selectedIds.size}
        isolatedHiddenCount={isolatedHiddenIds.size}
        onToggleMultiSelect={toggleMultiSelectPickAdd}
        selectionTypeFilter={selectionTypeFilter}
        onChangeSelectionTypeFilter={(f) => {
          selectionTypeFilterRef.current = f;
          setSelectionTypeFilter(f);
        }}
        onSelectAllVisible={() => {
          const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
          const next = new Set(selectable.map((e) => e.id));
          selectedIdsRef.current = next;
          setSelectedIds(next);
          appendLog(`Selected ${next.size} visible object(s).`, 'info');
        }}
        onInvertSelection={() => {
          const selectable = filterSelectableEntities(visibleEntities, selectionTypeFilterRef.current);
          const cur = selectedIdsRef.current;
          const next = new Set<string>();
          for (const ent of selectable) {
            if (!cur.has(ent.id)) next.add(ent.id);
          }
          selectedIdsRef.current = next;
          setSelectedIds(next);
          appendLog(`Inverted selection: ${next.size} object(s) selected.`, 'info');
        }}
        onIsolateSelectedLayers={() => startCommand('LAYISO')}
        onRestoreIsolatedLayers={() => startCommand('LAYUNISO')}
        onChangeUnits={(u, scaleGeometry) =>
          handleApplyUnitSystem({
            targetUnit: u,
            scaleGeometry,
            scaleAnnotationStyles: scaleGeometry,
            rescaleGridAndSnap: scaleGeometry,
            settingsPatch: { units: u },
          })
        }
        touchCrosshairMode={touchCrosshairMode}
        onToggleTouchCrosshair={() => setTouchCrosshairMode((v) => !v)}
        onOpenGuide={() => setActiveModal('tool_guide')}
        showCommandLine={showCommandLine && !cleanScreen}
        cleanScreen={cleanScreen}
        onToggleCleanScreen={() => setCleanScreen((v) => !v)}
        onOpenSystemModal={(m) => openSystemModal(m)}
        onToggleExtendedSetting={(key) =>
          updateDocument(
            (prev) => ({
              ...prev,
              settings: { ...prev.settings, [key]: prev.settings[key] === false },
            }),
            false
          )
        }
        workspaceProfiles={workspaceSystem.profiles}
        activeWorkspaceId={workspaceSystem.activeWorkspaceId}
        workspaceMode={workspaceMode}
        onSelectWorkspaceProfile={applyWorkspaceProfileById}
        onOpenWorkspaceSaveAs={() => setActiveModal('workspace_save_as')}
        onOpenWorkspaceSettings={() => setActiveModal('workspace_settings')}
        onOpenWorkspaceCustomize={() => openCustomizeToolbar('draw')}
        commandLineDock={uiArch.commandLineDock}
        commandLineExpanded={uiArch.commandLineExpanded}
        commandLineHeight={uiArch.commandLineHeight}
        commandLineFloatX={uiArch.commandLineFloatX}
        commandLineFloatY={uiArch.commandLineFloatY}
        commandLineFloatWidth={uiArch.commandLineFloatWidth}
        onChangeCommandLineDock={(dock) => setUiArch((prev) => ({ ...prev, commandLineDock: dock }))}
        onToggleCommandLineExpanded={() =>
          setUiArch((prev) => ({ ...prev, commandLineExpanded: !prev.commandLineExpanded }))
        }
        onChangeCommandLineHeight={(height) =>
          setUiArch((prev) => ({ ...prev, commandLineHeight: height }))
        }
        onStartDragCommandLine={startCommandLineDrag}
        onChangeCommandLineFloatWidth={(width) =>
          setUiArch((prev) => ({ ...prev, commandLineFloatWidth: width }))
        }
        onToggleCommandLineVisible={() => setShowCommandLine(false)}
        locked={uiArch.lockUi}
        onToggleLockUi={() => setUiArch((prev) => ({ ...prev, lockUi: !prev.lockUi }))}
        showStatusBar={uiArch.showStatusBar && !cleanScreen}
        onOpenUiManager={() => setUiManagerOpen(true)}
      />
      )}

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
          onToggleMultiSelect={toggleMultiSelectPickAdd}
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
      {(activeModal === 'print' || activeModal === 'pagesetup') && (
        <PrintPlotModal
          doc={doc}
          onUpdate={updateDocument}
          initialMode={activeModal === 'pagesetup' ? 'pagesetup' : 'plot'}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'settings' && (
        <WorkspaceSettingsModal
          doc={doc}
          onUpdate={updateDocument}
          onClose={() => setActiveModal(null)}
          workspacePreset={workspacePreset}
          onChangeWorkspacePreset={(preset) => applyWorkspaceProfileById(preset)}
          showFileTabs={showFileTabs}
          onToggleFileTabs={setShowFileTabs}
          showLayoutTabs={showLayoutTabs}
          onToggleLayoutTabs={setShowLayoutTabs}
          multiSelectMode={multiSelectMode}
          onToggleMultiSelect={(next) => {
            setMultiSelectMode(next);
            updateDocument(
              (prev) => ({
                ...prev,
                settings: { ...prev.settings, pickAdd: next ? 2 : 0 },
              }),
              false
            );
          }}
          linkedFileLabel={(() => {
            const t = tabFileTargetsRef.current.get(activeTabId);
            return t ? (t.kind === 'electron' ? t.filePath : t.fileName) : null;
          })()}
          onOpenFile={() => startCommand('OPEN')}
          onOpenSaveAs={() => setSaveFileDialogMode('save_as')}
          onOpenToolbars={() => openCustomizeToolbar('draw')}
          onOpenGuide={() => setActiveModal('tool_guide')}
          onSaveModelWorkspaceBg={handleChangeModelWorkspaceBg}
        />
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
          onBrowseComputer={() => startCommand('OPEN')}
          onClose={() => setActiveModal(null)}
        />
      )}
      <StudioOpenFileDialog
        open={openFileDialogOpen}
        openTabs={tabs.map((t) => ({
          id: t.id,
          filename: t.doc.metadata.filename,
          entityCount: t.doc.entities.length,
          isDirty: t.id === activeTabId ? isDirty : t.isDirty,
          doc: t.id === activeTabId ? doc : t.doc,
        }))}
        recentFiles={listRecentFiles()}
        onClose={() => setOpenFileDialogOpen(false)}
        onOpenFileObject={async (file, target) => {
          await importFileObject(file, target ?? null);
        }}
        onOpenDocument={(loadedDoc) => {
          applyImportedDocument(loadedDoc);
        }}
        onSwitchTab={switchToTab}
        onLoadTemplate={loadTemplate}
        onDeleteRecent={(fn) => {
          deleteRecentFile(fn);
          setRecentRefresh((n) => n + 1);
          showSaveToast(`Removed "${fn}" from recent files.`, 'success');
        }}
        onBrowseNativeOs={handleOpenNativeOsFilePicker}
      />
      <StudioSaveFileDialog
        open={saveFileDialogMode !== null}
        mode={saveFileDialogMode || 'save_as'}
        doc={doc}
        recentFiles={listRecentFiles()}
        lastSaveFormat={tabs.find((t) => t.id === activeTabId)?.lastSaveFormat}
        linkedFileLabel={(() => {
          const t = tabFileTargetsRef.current.get(activeTabId);
          return t ? (t.kind === 'electron' ? t.filePath : t.fileName) : null;
        })()}
        onClose={() => {
          setSaveFileDialogMode(null);
          closeAfterSaveTabIdRef.current = null;
        }}
        onConfirmSave={async (req) => {
          const res = await handleConfirmSaveDialog(req);
          if (res.ok && closeAfterSaveTabIdRef.current) {
            const idToClose = closeAfterSaveTabIdRef.current;
            closeAfterSaveTabIdRef.current = null;
            closeTab(idToClose, true);
          }
          return res;
        }}
        onSaveViaNativeOs={(formatId, stem) => {
          void saveDocumentAs(formatId as SaveAsFormat, stem, { destination: 'disk' });
        }}
      />
      <StudioLayoutsModal
        open={studioLayoutsOpen}
        currentLayout={studioDockLayout}
        savedLayouts={customDockLayouts}
        onClose={() => setStudioLayoutsOpen(false)}
        onSaveLayout={(name, existingId) => {
          setCustomDockLayouts((prev) => upsertCustomDockLayout(prev, name, studioDockLayout, existingId));
          showSaveToast(`Saved layout "${name}".`, 'success');
          appendLog(`LAYOUT: Saved custom workspace layout "${name}".`, 'info');
        }}
        onApplyLayout={(layout, name) => {
          setStudioDockLayout(cloneDockLayout(layout));
          showSaveToast(`Applied layout "${name}".`, 'success');
          appendLog(`LAYOUT: Restored custom workspace layout "${name}".`, 'info');
        }}
        onApplyPreset={(preset) => {
          handleApplyStudioPreset(preset);
        }}
        onRenameLayout={(id, newName) => {
          setCustomDockLayouts((prev) => renameCustomDockLayout(prev, id, newName));
          showSaveToast(`Renamed layout to "${newName}".`, 'success');
        }}
        onDeleteLayout={(id) => {
          setCustomDockLayouts((prev) => deleteCustomDockLayout(prev, id));
          showSaveToast('Deleted custom layout.', 'success');
        }}
        onResetDefault={handleResetStudioDockLayout}
        onFitFloatingToScreen={handleFitFloatingToScreen}
        onArrangeFloatingWindows={handleArrangeFloatingWindows}
      />
      <StudioShortcutsModal
        open={studioShortcutsOpen}
        onClose={() => setStudioShortcutsOpen(false)}
        onShortcutsChanged={(next) => {
          customShortcutsRef.current = next;
        }}
      />
      <StudioToolbarContextMenu
        state={toolbarContextMenu}
        layout={studioDockLayout}
        onClose={() => setToolbarContextMenu(null)}
        onToggleToolbar={(id) => setStudioDockLayout((prev) => toggleDockItemVisibility(prev, id))}
        onApplyPreset={handleApplyStudioToolbarPreset}
        onDockChange={(id, dock) => setStudioDockLayout((prev) => moveDockItem(prev, id, dock))}
        onToggleCollapse={(id) =>
          setStudioDockLayout((prev) => updateDockItem(prev, id, { collapsed: !prev.items[id].collapsed }))
        }
        onToggleLock={() => setStudioDockLayout((prev) => ({ ...prev, locked: !prev.locked }))}
      />
      <StudioRecoveryModal
        open={studioRecoveryOpen}
        currentDoc={doc}
        onClose={() => setStudioRecoveryOpen(false)}
        onRestoreSnapshot={(snapDoc, label) => {
          applyImportedDocument(snapDoc);
          setRecoveryDoc(null);
          showSaveToast(`Restored "${label}".`, 'success');
          appendLog(`RECOVERY: Restored snapshot "${label}".`, 'info');
        }}
      />
      <OpenSourceAcknowledgementsModal
        open={studioAcksOpen}
        onClose={() => setStudioAcksOpen(false)}
      />
      <StudioImportExportModal
        open={studioImportExportMode !== null}
        initialMode={studioImportExportMode || 'export'}
        doc={doc}
        onClose={() => setStudioImportExportMode(null)}
        onTriggerOpenFile={() => startCommand('OPEN')}
        onTriggerImportBlock={triggerInsertFileDialog}
        onExportFormat={(format: UnifiedExchangeFormat, filenameStem: string) => {
          void saveDocumentAs(format as SaveAsFormat, filenameStem);
        }}
        onOpenPlotPdf={() => setActiveModal('print')}
      />
      <StudioUnsavedDialog
        open={pendingCloseTabId !== null}
        filename={
          pendingCloseTabId
            ? tabs.find((t) => t.id === pendingCloseTabId)?.doc.metadata.filename || doc.metadata.filename
            : doc.metadata.filename
        }
        onCancel={() => {
          setPendingCloseTabId(null);
          pendingCloseQueueRef.current = [];
          closeAfterSaveTabIdRef.current = null;
        }}
        onDiscard={() => {
          const idToClose = pendingCloseTabId;
          setPendingCloseTabId(null);
          closeAfterSaveTabIdRef.current = null;
          if (idToClose) closeTab(idToClose, true);
          if (pendingCloseQueueRef.current.length > 0) {
            const [nextId, ...rest] = pendingCloseQueueRef.current;
            pendingCloseQueueRef.current = rest;
            setPendingCloseTabId(nextId);
          }
        }}
        onSave={() => {
          const idToClose = pendingCloseTabId;
          setPendingCloseTabId(null);
          if (!idToClose) return;
          if (idToClose !== activeTabIdRef.current) {
            switchToTab(idToClose);
          }
          const existingTarget = tabFileTargetsRef.current.get(idToClose);
          if (existingTarget) {
            const activeDoc = docRef.current;
            const nextDoc: DrawingDocument =
              activeDoc.metadata.filename === existingTarget.fileName
                ? activeDoc
                : { ...activeDoc, metadata: { ...activeDoc.metadata, filename: existingTarget.fileName } };
            const activeTabObj = tabsRef.current.find((t) => t.id === idToClose);
            const built = buildEditableDocumentPayload(
              nextDoc,
              existingTarget.format,
              resolveDxfVersionFromSaveAs(activeTabObj?.lastSaveFormat)
            );
            if (built) {
              void (async () => {
                const res = await overwriteLocalFileTarget(existingTarget, built.payload);
                if (res.ok) {
                  commitDiskSaveSuccess(
                    nextDoc,
                    existingTarget,
                    `Saved "${existingTarget.fileName}".`,
                    activeTabObj?.lastSaveFormat
                  );
                  closeTab(idToClose, true);
                } else {
                  closeAfterSaveTabIdRef.current = idToClose;
                  setSaveFileDialogMode('save');
                }
              })();
              return;
            }
          }
          closeAfterSaveTabIdRef.current = idToClose;
          setSaveFileDialogMode('save');
        }}
      />
      {activeModal === 'dwg_notice' && (
        <DwgCompatibilityModal
          onExportDxf={handleExportDxf}
          onExportSvg={handleExportSvg}
          onExportPng={handleExportPng}
          onExportNative={() =>
            saveDocumentAs('dwg_2018', doc.metadata.filename.replace(/\.[^.]+$/, '') || 'Drawing')
          }
          onImportFile={() => startCommand('OPEN')}
          onConvertDwgToDxf={() => dwgConvertInputRef.current?.click()}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'save_as' && (
        <SaveAsModal
          doc={doc}
          filename={doc.metadata.filename}
          recentFiles={listRecentFiles()}
          initialFormat={tabs.find((t) => t.id === activeTabId)?.lastSaveFormat}
          linkedFileLabel={(() => {
            const t = tabFileTargetsRef.current.get(activeTabId);
            return t ? (t.kind === 'electron' ? t.filePath : t.fileName) : null;
          })()}
          nativePickerBlockedNote={isCrossOriginIframe()}
          onSaveFormat={(format, baseName, options) => saveDocumentAs(format, baseName, options)}
          onOpenOsDialog={canAttemptNativeSaveDialog() ? () => startCommand('SAVEAS') : undefined}
          onConvertDwgToDxf={() => dwgConvertInputRef.current?.click()}
          onOpenPrintModal={() => setActiveModal('print')}
          onDeleteRecent={(fn) => {
            deleteRecentFile(fn);
            setRecentRefresh((n) => n + 1);
            showSaveToast(`Removed "${fn}" from Workspace History.`, 'success');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'dwg_props' && (
        <DrawingPropertiesModal
          doc={doc}
          linkedFileLabel={(() => {
            const t = tabFileTargetsRef.current.get(activeTabId);
            return t ? (t.kind === 'electron' ? t.filePath : t.fileName) : null;
          })()}
          onSaveMetadata={(patch) => {
            updateDocument(
              (prev) => ({
                ...prev,
                metadata: { ...prev.metadata, ...patch },
              }),
              true
            );
            showSaveToast('Updated Drawing Properties.', 'success');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'toolbar_customize' && (
        <ToolbarCustomizeModal
          config={toolbarConfig}
          initialTab={toolbarCustomizeTab}
          onChange={setToolbarConfig}
          activeWorkspaceName={activeWorkspaceProfile.name}
          panelDockConfig={panelDockConfig}
          onChangePanelDockConfig={setPanelDockConfig}
          onResetToWorkspaceDefault={() =>
            setToolbarConfig(
              cloneToolbarConfig(
                getBuiltInWorkspaceProfile(activeWorkspaceProfile.basePreset).toolbarConfig
              )
            )
          }
          onSaveWorkspaceAs={() => setActiveModal('workspace_save_as')}
          onClose={() => setActiveModal(null)}
        />
      )}
      {uiManagerOpen && (
        <UiLayoutManagerPanel
          uiArch={uiArch}
          onChangeUiArch={setUiArch}
          toolbarConfig={toolbarConfig}
          onChangeToolbarConfig={setToolbarConfig}
          panelDockConfig={panelDockConfig}
          onChangePanelDockConfig={setPanelDockConfig}
          showFileTabs={showFileTabs}
          onToggleFileTabs={setShowFileTabs}
          showLayoutTabs={showLayoutTabs}
          onToggleLayoutTabs={setShowLayoutTabs}
          showCommandLine={showCommandLine}
          onToggleCommandLine={setShowCommandLine}
          ribbonCollapsed={ribbonCollapsed}
          onToggleRibbonCollapsed={setRibbonCollapsed}
          cleanScreen={cleanScreen}
          onToggleCleanScreen={setCleanScreen}
          quickPropsEnabled={quickPropsEnabled}
          onToggleQuickProps={setQuickPropsEnabled}
          settings={doc.settings}
          onUpdateSettings={(patch) =>
            updateDocument(
              (prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }),
              false
            )
          }
          onResetLayout={() => {
            const builtIn = getBuiltInWorkspaceProfile(activeWorkspaceProfile.basePreset);
            setToolbarConfig(cloneToolbarConfig(builtIn.toolbarConfig));
            setPanelDockConfig(clonePanelDockConfig(builtIn.panelDockConfig));
            setShowFileTabs(builtIn.showFileTabs);
            setShowLayoutTabs(builtIn.showLayoutTabs);
            setShowCommandLine(builtIn.showCommandLine);
            setRibbonCollapsed(builtIn.ribbonCollapsed);
            setCleanScreen(false);
            setUiArch({
              lockUi: false,
              showRibbon: true,
              showStatusBar: true,
              showQuickAccessBar: true,
              commandLineDock: 'bottom',
              commandLineExpanded: false,
              commandLineHeight: 132,
              commandLineFloatX: 120,
              commandLineFloatY: 420,
              commandLineFloatWidth: 680,
              panelTabOrder: ['layers', 'properties', 'civil3d', 'blocks', 'groups', 'xrefs', 'markups', 'design', 'explorer'],
              hiddenPanelTabs: [],
              realTimePreview: true,
              crossTabSync: true,
            });
            showSaveToast('UI layout reset to workspace default.', 'success');
          }}
          onClose={() => setUiManagerOpen(false)}
        />
      )}
      {expressModal && (
        <ExpressModalRouter
          modal={expressModal}
          doc={doc}
          selectedIds={selectedIds}
          onUpdateDocument={updateDocument}
          onApplyTextCase={(mode) => {
            let changed = 0;
            updateDocument((prev) => {
              const res = changeTextCaseInDocument(prev, selectedIds, mode);
              changed = res.changedCount;
              return res.doc;
            }, true);
            showSaveToast(
              changed > 0
                ? `TCASE: Updated case on ${changed} text object(s).`
                : 'TCASE: No text objects changed.',
              changed > 0 ? 'success' : 'error'
            );
            appendLog(`TCASE (${mode}): Updated ${changed} text object(s).`, 'info');
          }}
          onSelectIds={setSelectedIds}
          onZoomToEntity={zoomToEntity}
          onToast={showSaveToast}
          onClose={() => setExpressModal(null)}
        />
      )}
      {activeModal === 'workspace_save_as' && (
        <SaveWorkspaceModal
          profiles={workspaceSystem.profiles}
          activeProfile={activeWorkspaceProfile}
          currentToolbarConfig={toolbarConfig}
          currentPanelDockConfig={panelDockConfig}
          currentBasePreset={workspacePreset}
          currentModuleMode={moduleMode}
          onSave={handleSaveCurrentWorkspaceAs}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'workspace_settings' && (
        <WorkspaceSettingsDialog
          workspaceSystem={workspaceSystem}
          onUpdateWorkspaceSystem={(next) => {
            setWorkspaceSystem(next);
            showSaveToast('Updated Workspace Settings.', 'success');
          }}
          onSelectWorkspace={applyWorkspaceProfileById}
          onResetBuiltIn={handleResetBuiltInWorkspace}
          onOpenSaveAs={() => setActiveModal('workspace_save_as')}
          onOpenCustomize={() => openCustomizeToolbar('draw')}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'multi_viewport' && (
        <MultiViewportModal
          doc={doc}
          onUpdateDocument={updateDocument}
          onSwitchLayout={switchLayout}
          onStartCornerDraw={() => {
            setActiveModal(null);
            startCommand('MVIEW');
          }}
          onEnterMspace={(vpId) => {
            activeViewportIdRef.current = vpId;
            selectedViewportIdRef.current = null;
            setSelectedViewportId(null);
            setSelectedIds(new Set());
            setActiveViewportId(vpId);
          }}
          onNotify={(msg, kind) => showSaveToast(msg, kind || 'success')}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'qselect' && (
        <QSelectModal
          entities={visibleEntities}
          layers={doc.layers}
          currentSelectedIds={selectedIds}
          currentSelectedCount={selectedIds.size}
          onApply={(matchedIds, mode) => {
            const next = applySelectionMode(selectedIdsRef.current, matchedIds, mode);
            selectedIdsRef.current = next;
            setSelectedIds(next);
            appendLog(`QSELECT (${mode}): ${next.size} object(s) selected.`, 'command');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'filter' && (
        <SelectionFilterModal
          doc={doc}
          entities={visibleEntities}
          currentSelectedCount={selectedIds.size}
          onApply={(matchedIds, mode) => {
            if (mode === 'isolate') {
              const keepSet = new Set(matchedIds);
              const spaceEnts = getSpaceEntities(docRef.current);
              const nextHidden = new Set<string>(isolatedHiddenIdsRef.current);
              for (const ent of spaceEnts) {
                if (keepSet.has(ent.id)) nextHidden.delete(ent.id);
                else nextHidden.add(ent.id);
              }
              isolatedHiddenIdsRef.current = nextHidden;
              setIsolatedHiddenIds(nextHidden);
              selectedIdsRef.current = keepSet;
              setSelectedIds(keepSet);
              appendLog(
                `FILTER (Isolate): Showing ${keepSet.size} matching object(s); hid ${nextHidden.size}.`,
                'command'
              );
              scheduleCanvasRender();
              return;
            }
            const next = applySelectionMode(selectedIdsRef.current, matchedIds, mode);
            selectedIdsRef.current = next;
            setSelectedIds(next);
            appendLog(`FILTER (${mode}): ${next.size} object(s) selected.`, 'command');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'tool_guide' && (
        <ToolGuideModal onRunCommand={startCommand} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'about' && (
        <AboutModal
          onClose={() => setActiveModal(null)}
          onOpenAcknowledgements={() => {
            setActiveModal(null);
            setStudioAcksOpen(true);
          }}
        />
      )}

      {civilStudioTab && (
        <Suspense
          fallback={
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[130] px-4 py-2 rounded-lg cm-surface-solid border border-[var(--cm-border)] text-xs text-[var(--cm-text)] shadow-lg">
              Loading Civil 3D Studio...
            </div>
          }
        >
        <Civil3DStudioModal
          doc={doc}
          initialTab={civilStudioTab}
          onUpdateDocument={updateDocument}
          onClose={() => setCivilStudioTab(null)}
          onLoadSampleSite={() => startCommand('SAMPLE_WORLD3D')}
          onSwitch3dOrbit={() => {
            changeModuleMode('3d');
            setView3dPresetRequest((prev) => ({ preset: 'sw_iso', seq: (prev?.seq || 0) + 1 }));
          }}
          onOpenSplitViewport={() => setPlanProfileSplitOpen(true)}
          onStatusMessage={(msg) => showSaveToast(msg, 'success')}
        />
        </Suspense>
      )}

      {planProfileSplitOpen && (
        <Suspense
          fallback={
            <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[130] px-4 py-2 rounded-lg cm-surface-solid border border-[var(--cm-border)] text-xs text-[var(--cm-text)] shadow-lg">
              Loading Plan &amp; Profile Split View...
            </div>
          }
        >
        <PlanProfileSplitView
          doc={doc}
          onUpdateDocument={updateDocument}
          onClose={() => setPlanProfileSplitOpen(false)}
          onStatusMessage={(msg) => showSaveToast(msg, 'success')}
        />
        </Suspense>
      )}

      {systemModalState && (
        <CadSystemModals
          modal={systemModalState.modal}
          doc={doc}
          camera={camera}
          selectedIds={selectedIds}
          clipboard={clipboard}
          clipboardBasePoint={clipboardBasePoint}
          copiedLink={copiedLink}
          attdefTargetPoint={systemModalState.attdefPoint}
          targetEntityId={systemModalState.entityId}
          targetBlockName={systemModalState.blockName}
          pendingArrayCenter={pendingArrayCenter}
          onUpdate={updateDocument}
          onUpdateSpaceEntities={(updater, rec) => updateSpaceEntities((ents) => updater(ents), rec)}
          onAppendSpaceEntities={(newEnts) => updateSpaceEntities((ents) => [...ents, ...newEnts], true)}
          onLoadCloudDoc={(loadedDoc) => {
            updateDocument(() => loadedDoc, true);
            setSelectedIds(new Set());
            const container = containerRef.current;
            const vw = container?.clientWidth || 1024;
            const vh = container?.clientHeight || 680;
            animateCameraTo(computeModelFitCamera(loadedDoc, vw, vh), { durationMs: 240 });
            appendLog(`CLOUDSYNC: Loaded "${loadedDoc.metadata.filename}" (${loadedDoc.entities.length} entities).`, 'info');
          }}
          onConfirmGdtFrames={(frames) => {
            setPendingGdtFrames(frames);
            startCommand('TOLERANCE', { fromDialog: true });
          }}
          onSelectIds={setSelectedIds}
          onStartHatchPick={(pat, scaleVal, settingsPatch) => {
            updateDocument(
              (prev) => ({ ...prev, settings: { ...prev.settings, ...settingsPatch } }),
              false
            );
            startCommand(pat === 'GRADIENT' ? 'GRADIENT' : 'BHATCH', {
              textParam: pat,
              numericParam: scaleVal,
              fromDialog: true,
            });
          }}
          onApplyHatchToSelection={(settingsPatch) => {
            const curDoc = docRef.current;
            const mergedSettings: DraftingSettings = { ...curDoc.settings, ...settingsPatch };
            updateDocument((prev) => ({ ...prev, settings: mergedSettings }), false);
            const curSpace = getSpaceEntities(curDoc);
            const selEnts = curSpace.filter((e) => selectedIds.has(e.id));
            if (selEnts.length === 0) {
              appendLog('BHATCH: Select closed shapes first, or use Pick Points on Canvas.', 'error');
              return;
            }
            const hStyle = (mergedSettings.hatchStyle ?? 0) as 0 | 1 | 2;
            const gapTol = mergedSettings.hatchGapTolerance ?? 0.5;
            const createdHatches: CadEntity[] = [];
            const retainedBnds: CadEntity[] = [];
            const extracted = selEnts
              .map((ent) => ({ ent, poly: extractClosedEntityPolygon(ent) }))
              .filter((it): it is { ent: CadEntity; poly: Point2D[] } => Boolean(it.poly && it.poly.length >= 3));
            extracted.sort((a, b) => polygonShoelaceArea(b.poly) - polygonShoelaceArea(a.poly));
            const consumed = new Set<string>();
            for (let i = 0; i < extracted.length; i++) {
              const outer = extracted[i];
              if (consumed.has(outer.ent.id)) continue;
              const holes: Point2D[][] = [];
              if (hStyle !== 2) {
                for (let j = i + 1; j < extracted.length; j++) {
                  const inner = extracted[j];
                  if (consumed.has(inner.ent.id)) continue;
                  if (inner.poly.every((v) => pointInPolygon(v, outer.poly))) {
                    holes.push(inner.poly);
                    consumed.add(inner.ent.id);
                  }
                }
              }
              createdHatches.push(buildHatchEntityFromSettings(outer.poly, holes, baseEntityProps(), mergedSettings));
              if (mergedSettings.hatchRetainBoundary) {
                retainedBnds.push({
                  ...baseEntityProps(),
                  id: createId('bnd'),
                  type: 'polyline',
                  points: outer.poly,
                  closed: true,
                });
              }
            }
            if (createdHatches.length === 0) {
              const loops = detectClosedLoopsFromEntities(selEnts, Math.max(0.1, gapTol));
              for (const lp of loops) {
                if (lp.vertices.length >= 3) {
                  createdHatches.push(buildHatchEntityFromSettings(lp.vertices, undefined, baseEntityProps(), mergedSettings));
                }
              }
            }
            if (createdHatches.length > 0) {
              updateSpaceEntities((ents) => [...ents, ...retainedBnds, ...createdHatches], true);
              showSaveToast(`Applied "${mergedSettings.hatchPattern || 'ANSI31'}" to ${createdHatches.length} boundary(s).`, 'success');
              appendLog(`BHATCH: Applied "${mergedSettings.hatchPattern || 'ANSI31'}" to ${createdHatches.length} boundary(s).`, 'info');
            } else {
              appendLog('BHATCH: Selected objects did not form any closed boundary loop.', 'error');
            }
          }}
          onRecreateBoundary={(hatch) => {
            const newBoundaries: CadEntity[] = [
              {
                ...baseEntityProps(),
                id: createId('bnd_recreate'),
                type: 'polyline',
                layerId: hatch.layerId,
                points: hatch.boundary.map((p) => ({ ...p })),
                closed: true,
              },
              ...(hatch.holes || []).map((hPts) => ({
                ...baseEntityProps(),
                id: createId('bnd_hole'),
                type: 'polyline' as const,
                layerId: hatch.layerId,
                points: hPts.map((p) => ({ ...p })),
                closed: true,
              })),
            ];
            updateSpaceEntities((ents) => [...ents, ...newBoundaries], true);
            setSelectedIds(new Set(newBoundaries.map((b) => b.id)));
            showSaveToast(`Recreated ${newBoundaries.length} closed boundary polyline(s).`, 'success');
            appendLog(`HATCHGENERATEBOUNDARY: Recreated ${newBoundaries.length} closed boundary polyline(s).`, 'info');
          }}
          onApplyCamera={(cam) => {
            recordCameraHistory(cameraRef.current);
            animateCameraTo(cam, { durationMs: 240 });
          }}
          onPasteFromSpecial={({ mode, insertPt, scale, rotationDeg, blockName, textPayload }) => {
            if (mode === 'entities') {
              performPasteAtPoint(insertPt, { scale, rotationDeg, asBlock: false });
            } else if (mode === 'block') {
              performPasteAtPoint(insertPt, { scale, rotationDeg, asBlock: true, blockName });
            } else if (mode === 'original') {
              performPasteOriginal();
            } else if (mode === 'hyperlink') {
              performPasteAsHyperlink(textPayload);
            } else if (mode === 'mtext') {
              const txt = (textPayload || '').trim();
              if (!txt) return;
              const curDoc = docRef.current;
              const baseH =
                curDoc.textStyles.find((s) => s.id === curDoc.activeTextStyleId)?.height ||
                curDoc.dimStyles.find((d) => d.id === curDoc.activeDimStyleId)?.textHeight ||
                180;
              const h = Math.max(10, baseH * (scale > 0 ? scale : 1));
              const id = createId('mtxt');
              updateSpaceEntities(
                (ents) => [
                  ...ents,
                  {
                    ...baseEntityProps(),
                    id,
                    type: 'mtext',
                    position: insertPt,
                    text: txt,
                    height: h,
                    width: Math.max(h * 12, 2400),
                    rotation: rotationDeg || 0,
                    align: 'left',
                    justify: 'TL',
                    styleId: curDoc.activeTextStyleId || 'txt_standard',
                  },
                ],
                true
              );
              setSelectedIds(new Set([id]));
              showSaveToast('Pasted MText into drawing.', 'success');
              appendLog(`PASTESPEC: Inserted MText at (${insertPt.x.toFixed(1)}, ${insertPt.y.toFixed(1)}).`, 'info');
            } else if (mode === 'table') {
              const raw = (textPayload || '').trim();
              if (!raw) return;
              const normalized = raw.includes('\t') && !raw.includes(',') ? raw.replace(/\t/g, ',') : raw;
              const parsed = parseTableCsv(normalized);
              if (parsed.length === 0) return;
              const cols = Math.max(...parsed.map((r) => r.length), 1);
              const curDoc = docRef.current;
              const baseH =
                curDoc.textStyles.find((s) => s.id === curDoc.activeTextStyleId)?.height || 180;
              const sFactor = scale > 0 ? scale : 1;
              const tbl = buildTableEntity(
                insertPt,
                parsed.length,
                cols,
                1600 * sFactor,
                460 * sFactor,
                baseH * sFactor,
                curDoc.activeLayerId
              );
              const filledCells = parsed.map((row) => {
                const padded = [...row];
                while (padded.length < cols) padded.push('');
                return padded;
              });
              const created = { ...tbl, cells: filledCells };
              updateSpaceEntities((ents) => [...ents, created], true);
              setSelectedIds(new Set([created.id]));
              showSaveToast(`Pasted ${parsed.length}×${cols} schedule table.`, 'success');
              appendLog(`PASTESPEC: Inserted ${parsed.length}×${cols} table from text.`, 'info');
            }
          }}
          onAttachHyperlink={(url) => applyHyperlinkToSelectionOrPlace(url)}
          onInsertFieldText={(textVal, height) => {
            const cw = canvasRef.current?.clientWidth || 1000;
            const ch = canvasRef.current?.clientHeight || 700;
            const centerWorld = screenToWorld({ x: cw / 2, y: ch / 2 }, cameraRef.current);
            const curDoc = docRef.current;
            const id = createId('mtxt');
            updateSpaceEntities(
              (ents) => [
                ...ents,
                {
                  ...baseEntityProps(),
                  id,
                  type: 'mtext',
                  position: centerWorld,
                  text: textVal,
                  height,
                  width: Math.max(1800, textVal.length * height * 0.72),
                  rotation: 0,
                  align: 'left',
                  justify: 'TL',
                  styleId: curDoc.activeTextStyleId || 'txt_standard',
                },
              ],
              true
            );
            setSelectedIds(new Set([id]));
            scheduleCanvasRender();
          }}
          onOpenPageSetup={() => setActiveModal('pagesetup')}
          sessionStartMs={sessionStartMsRef.current}
          actionRecording={actionRecording}
          recordedSteps={recordedSteps}
          onToggleActionRecording={() => startCommand('ACTRECORD')}
          onStopActionRecording={(macroName) => {
            setActionRecording(false);
            if (recordedSteps.length > 0) {
              const name = (macroName || '').trim() || `Macro_${(docRef.current.actionMacros?.length || 0) + 1}`;
              updateDocument(
                (prev) => ({
                  ...prev,
                  actionMacros: [
                    ...(prev.actionMacros || []),
                    {
                      id: createId('mac'),
                      name,
                      createdAt: new Date().toISOString(),
                      steps: recordedSteps,
                    },
                  ],
                }),
                true
              );
              showSaveToast(`Saved Action Macro "${name}" (${recordedSteps.length} steps).`, 'success');
              appendLog(`ACTSTOP: Saved Action Macro "${name}" (${recordedSteps.length} steps).`, 'command');
            }
          }}
          onPlayActionSteps={(steps) => {
            const runLines = steps.map((st) => (st.param ? `${st.command} ${st.param}` : st.command));
            const stepAt = (idx: number) => {
              if (idx >= runLines.length) return;
              handleCommandLineSubmit(runLines[idx]);
              window.setTimeout(() => stepAt(idx + 1), 40);
            };
            stepAt(0);
          }}
          onExecuteScriptLines={(lines) => {
            const stepAt = (idx: number) => {
              if (idx >= lines.length) return;
              handleCommandLineSubmit(lines[idx]);
              window.setTimeout(() => stepAt(idx + 1), 40);
            };
            stepAt(0);
          }}
          onInsertResultToCmd={(val) => {
            if (activeCommand) {
              handleCommandLineSubmit(val);
            } else {
              appendLog(`QuickCalc Result: ${val}`, 'info');
            }
          }}
          onSwitchLayout={switchLayout}
          onExecuteCommand={(cId) => startCommand(cId)}
          onNotify={(msg, kind) => showSaveToast(msg, kind === 'error' ? 'error' : 'success')}
          onClose={() => setSystemModalState(null)}
        />
      )}

      {/* Leader / Multileader Rich Editor Modal */}
      {leaderEditorState && (
        <LeaderEditorModal
          mode={leaderEditorState.mode}
          isMulti={leaderEditorState.isMulti}
          initialText={leaderEditorState.initialText}
          initialOptions={leaderEditorState.initialOptions}
          initialSide={leaderEditorState.initialSide}
          doc={doc}
          branchCount={leaderEditorState.branchCount}
          onConfirm={({ text, isMulti, options, applyAngleToArm }) => {
            const nextDraft: LeaderDraftOptions = {
              ...options,
              defaultText: text.trim().length > 0 ? text : options.defaultText,
            };
            updateLeaderDraftOpts(nextDraft);
            if (leaderEditorState.mode === 'create' && leaderEditorState.contentFirstAnchor) {
              const anchor = leaderEditorState.contentFirstAnchor;
              setActiveCommand((prev) => ({
                id: isMulti ? 'MLEADER' : 'LEADER',
                step: prev?.step ?? 0,
                points: [anchor],
                refs: [],
                selectedIdsAtStart: [],
                numericParam: 0,
                numericParam2: 0,
                textParam: 'content_first',
                targetEntityIds: [],
                pendingLeaderText: text,
              }));
              appendLog(
                `${isMulti ? 'MLEADER' : 'LEADER'}: Text captured. Now pick arrowhead tip point.`,
                'command'
              );
              setLeaderEditorState(null);
              scheduleCanvasRender();
              return;
            }
            if (leaderEditorState.mode === 'create' && leaderEditorState.points) {
              const baseProps = baseEntityProps();
              const created: LeaderEntity = {
                ...baseProps,
                id: createId('lead'),
                type: 'leader',
                points: leaderEditorState.points,
                text,
                textHeight: options.textHeight,
                isMulti,
                ...applyOptionsToLeaderFields(options),
              };
              updateSpaceEntities((ents) => [...ents, created], true);
              appendLog(`${isMulti ? 'MLEADER' : 'LEADER'}: Placed callout.`, 'info');
              setLeaderEditorState(null);
              return;
            }
            if (leaderEditorState.mode === 'edit' && leaderEditorState.entityId) {
              const targetId = leaderEditorState.entityId;
              updateSpaceEntities(
                (ents) =>
                  ents.map((item) => {
                    if (item.id !== targetId || item.type !== 'leader') return item;
                    let updated: LeaderEntity = {
                      ...item,
                      text,
                      isMulti,
                      textHeight: options.textHeight,
                      ...applyOptionsToLeaderFields(options),
                    };
                    if (applyAngleToArm && options.leaderAnglePreset !== null && options.leaderAnglePreset !== undefined) {
                      updated = applyLeaderAnglePresetToEntity(updated, options.leaderAnglePreset);
                    }
                    return updated;
                  }),
                true
              );
              appendLog(`Updated ${isMulti ? 'MULTILEADER' : 'LEADER'} text & formatting.`, 'info');
              setLeaderEditorState(null);
            }
          }}
          onCancel={() => setLeaderEditorState(null)}
          onAddBranch={
            leaderEditorState.mode === 'edit' && leaderEditorState.entityId
              ? () => {
                  const targetId = leaderEditorState.entityId!;
                  setActiveCommand({
                    id: 'ADD_LEADER',
                    step: 0,
                    points: [],
                    refs: [],
                    selectedIdsAtStart: [targetId],
                    numericParam: 0,
                    numericParam2: 0,
                    textParam: '',
                    targetEntityIds: [targetId],
                  });
                  appendLog('ADD_LEADER: Click new arrow tip location(s), press ESC when done.', 'command');
                }
              : undefined
          }
          onRemoveLastBranch={
            leaderEditorState.mode === 'edit' && leaderEditorState.entityId
              ? () => {
                  const targetId = leaderEditorState.entityId!;
                  updateSpaceEntities(
                    (ents) =>
                      ents.map((item) =>
                        item.id === targetId && item.type === 'leader' && (item.branches?.length || 0) > 0
                          ? removeBranchFromLeader(item, (item.branches?.length || 1) - 1)
                          : item
                      ),
                    true
                  );
                  setLeaderEditorState((prev) =>
                    prev ? { ...prev, branchCount: Math.max(0, (prev.branchCount || 0) - 1) } : null
                  );
                  appendLog('REMOVE_LEADER: Removed last branch arm.', 'info');
                }
              : undefined
          }
          onSaveAsStyle={(name, opts) => {
            const createdStyle: MLeaderStyle = {
              id: createId('mlstyle'),
              name,
              leaderType: opts.leaderType,
              maxPoints: opts.maxPoints,
              hasArrowhead: opts.hasArrowhead,
              arrowStyle: opts.arrowStyle,
              arrowSize: opts.arrowSize,
              hasDogleg: opts.hasDogleg,
              doglegLength: opts.doglegLength,
              landingGap: opts.landingGap,
              textHeight: opts.textHeight,
              textStyleId: opts.textStyleId,
              textColor: opts.textColor,
              leaderColor: opts.leaderColor,
              contentType: opts.contentType,
              tagShape: opts.tagShape,
              blockName: opts.blockName || undefined,
              tagSize: opts.tagSize,
              textAttachment: opts.textAttachment,
              textAlign: opts.textAlign,
              textVerticalAlign: opts.textVerticalAlign,
              textWidth: opts.textWidth > 0 ? opts.textWidth : undefined,
              lineSpacingFactor: opts.lineSpacingFactor,
              textRotation: Math.abs(opts.textRotation || 0) > 1e-4 ? opts.textRotation : undefined,
              leaderAnglePreset: opts.leaderAnglePreset ?? undefined,
              fontBold: opts.fontBold || undefined,
              fontItalic: opts.fontItalic || undefined,
              fontUnderline: opts.fontUnderline || undefined,
              fontStrikethrough: opts.fontStrikethrough || undefined,
              textPrefix: opts.textPrefix || undefined,
              textSuffix: opts.textSuffix || undefined,
              prefixSuffixMode: opts.prefixSuffixMode === 'each_line' ? 'each_line' : undefined,
              frameStyle: opts.frameStyle,
              boxed: opts.frameStyle !== 'none',
              backgroundMask: opts.backgroundMask,
              backgroundMaskColor: opts.backgroundMaskColor || undefined,
              annotative: opts.annotative,
              defaultText: opts.defaultText || undefined,
            };
            updateDocument(
              (prev) => ({
                ...prev,
                mleaderStyles: [...(prev.mleaderStyles || []), createdStyle],
                activeMLeaderStyleId: createdStyle.id,
              }),
              true
            );
            updateLeaderDraftOpts((prev) => ({ ...prev, styleId: createdStyle.id }));
            appendLog(`MLEADERSTYLE: Saved and activated style "${name}".`, 'info');
          }}
        />
      )}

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
            const sel = getSpaceEntities(doc).filter((e) => selectedIds.has(e.id));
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
            updateSpaceEntities((ents) => [...ents, ...clones], true);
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
    className={`w-full px-3 py-1.5 text-left hover:bg-[#132844] ${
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
    <UniversalWindow
      title={title}
      subtitle={hint}
      width="max-w-sm"
      minWidth={280}
      maximizable={false}
      onClose={onCancel}
      bodyClassName="p-3.5 text-xs space-y-3"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 rounded bg-[#132844] hover:bg-[#132844] text-[#cbd5e1] text-[11px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(val)}
            className="px-3 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold text-[11px]"
          >
            Confirm
          </button>
        </div>
      }
    >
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
        className="w-full bg-[#071120] border border-[#1b3456] rounded p-2 text-white font-mono-cad focus:outline-none focus:border-[#38bdf8]"
      />
    </UniversalWindow>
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
    <UniversalWindow
      title="Rectangular Array"
      subtitle="Distribute copies across rows and columns"
      width="max-w-sm"
      minWidth={280}
      maximizable={false}
      onClose={onCancel}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onConfirm(rows, cols, rowSpace, colSpace);
        }
      }}
      bodyClassName="p-3.5 text-xs"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1 rounded bg-[#132844] hover:bg-[#132844] text-[#cbd5e1] text-[11px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(rows, cols, rowSpace, colSpace)}
            className="px-3 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0f172a] font-semibold text-[11px]"
          >
            Create Array
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Rows</span>
          <input
            type="number"
            min={1}
            max={50}
            value={rows}
            onChange={(e) => setRows(Math.max(1, Number(e.target.value) || 1))}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white font-mono-cad"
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
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white font-mono-cad"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Row Offset</span>
          <input
            type="number"
            value={rowSpace}
            onChange={(e) => setRowSpace(Number(e.target.value) || 0)}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white font-mono-cad"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[#94a3b8]">Column Offset</span>
          <input
            type="number"
            value={colSpace}
            onChange={(e) => setColSpace(Number(e.target.value) || 0)}
            className="w-full bg-[#071120] border border-[#1b3456] rounded px-2 py-1 text-white font-mono-cad"
          />
        </label>
      </div>
    </UniversalWindow>
  );
};
