import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StudioBrandLogo } from '../../components/studio/StudioBrandLogo';
import { OpenSourceAcknowledgementsModal } from '../../components/studio/OpenSourceAcknowledgementsModal';
import { createSampleViewerDocument } from '../parser/viewerMapper';
import { parseDrawingFile } from '../parser/viewerParserClient';
import {
  computeZoomExtentsCamera,
  renderViewerScene,
  screenToWorld,
  worldToScreen,
} from '../renderer/viewerRenderer';
import type {
  ViewerCamera,
  ViewerDocument,
  ViewerEntity,
  ViewerParseProgress,
  ViewerPoint,
} from '../types';
import { ViewerCommandLine } from './ViewerCommandLine';
import { ViewerDockPanel } from './ViewerDockPanel';
import {
  ViewerAngleIcon,
  ViewerAreaIcon,
  ViewerCalibrateIcon,
  ViewerChevronsLeftIcon,
  ViewerChevronsRightIcon,
  ViewerCloseIcon,
  ViewerDistanceIcon,
  ViewerExtentsIcon,
  ViewerLayersIcon,
  ViewerMeasureListIcon,
  ViewerOpenIcon,
  ViewerPanIcon,
  ViewerPinIcon,
  ViewerPinOffIcon,
  ViewerPolylineDistIcon,
  ViewerPrintIcon,
  ViewerPropertiesIcon,
  ViewerRadiusIcon,
  ViewerRedoIcon,
  ViewerSaveIcon,
  ViewerSelectIcon,
  ViewerShieldIcon,
  ViewerSnapCenterIcon,
  ViewerSnapEndIcon,
  ViewerSnapIntIcon,
  ViewerSnapMidIcon,
  ViewerStudioIcon,
  ViewerUndoIcon,
  ViewerZoomInIcon,
  ViewerZoomOutIcon,
} from './ViewerIcons';
import { ViewerLayersPanel } from './ViewerLayersPanel';
import { ViewerMeasurementOverlay, type ActiveMeasureOverlayMode } from './ViewerMeasurementOverlay';
import { ViewerMeasurementsPanel } from './ViewerMeasurementsPanel';
import { ViewerMenuBar } from './ViewerMenuBar';
import { ViewerPropertiesPanel } from './ViewerPropertiesPanel';
import { ViewerRibbon, type ViewerRibbonMode } from './ViewerRibbon';
import { pickViewerEntity } from './viewerHitTest';
import {
  bringViewerPanelToFront,
  createDefaultViewerLayout,
  loadViewerLayout,
  saveViewerLayout,
  updateViewerPanel,
  type ViewerLayoutState,
  type ViewerPanelDock,
  type ViewerPanelId,
} from './viewerLayout';
import {
  DEFAULT_EXTENDED_SNAP,
  computeCalibrationScale,
  createAngleMeasurement,
  createAreaMeasurement,
  createDistanceMeasurement,
  createPolylineDistanceMeasurement,
  createRadiusMeasurement,
  downloadMeasurementsCsv,
  findViewerSnapExtended,
  formatAngleDeg,
  formatAreaValue,
  formatLengthValue,
  normalizeDrawingUnit,
  type ExtendedSnapConfig,
  type ExtendedSnapResult,
  type MeasureUnitSettings,
  type ViewerMeasureItem,
  type ViewerUnit,
} from './viewerMeasurements';
import { CadMasterTouchViewer } from './CadMasterTouchViewer';
import { detectTouchViewerLayout } from './touchGeometry';

interface CadMasterViewerProps {
  onExitToStudio?: () => void;
}

type ViewerSheetTab = 'model' | 'layout1' | 'layout2';

function renderSelectionOverlay(
  ent: ViewerEntity,
  camera: ViewerCamera,
  w: number,
  h: number
): React.ReactNode {
  const s = (pt: ViewerPoint) => worldToScreen(pt, camera, w, h);
  const stroke = '#2dd4bf';
  const common = {
    fill: 'none',
    stroke,
    strokeWidth: 2.5,
    strokeDasharray: '6 4',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  if (ent.type === 'line') {
    const a = s(ent.p1);
    const b = s(ent.p2);
    return (
      <>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...common} />
        <rect x={a.x - 3.5} y={a.y - 3.5} width={7} height={7} fill="#0b0f17" stroke={stroke} strokeWidth={1.5} />
        <rect x={b.x - 3.5} y={b.y - 3.5} width={7} height={7} fill="#0b0f17" stroke={stroke} strokeWidth={1.5} />
      </>
    );
  }
  if (ent.type === 'polyline') {
    if (ent.points.length < 2) return null;
    const pts = ent.points.map(s);
    const d = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return (
      <>
        {ent.closed ? <polygon points={d} {...common} /> : <polyline points={d} {...common} />}
        {pts.slice(0, 64).map((p, idx) => (
          <rect key={idx} x={p.x - 3} y={p.y - 3} width={6} height={6} fill="#0b0f17" stroke={stroke} strokeWidth={1.4} />
        ))}
      </>
    );
  }
  if (ent.type === 'circle') {
    const c = s(ent.center);
    const r = Math.max(2, ent.radius * camera.zoom);
    return (
      <>
        <circle cx={c.x} cy={c.y} r={r} {...common} />
        <circle cx={c.x} cy={c.y} r={3.5} fill="#0b0f17" stroke={stroke} strokeWidth={1.5} />
      </>
    );
  }
  if (ent.type === 'arc') {
    const c = s(ent.center);
    const r = Math.max(2, ent.radius * camera.zoom);
    const p1 = { x: c.x + Math.cos(ent.startAngle) * r, y: c.y - Math.sin(ent.startAngle) * r };
    const p2 = { x: c.x + Math.cos(ent.endAngle) * r, y: c.y - Math.sin(ent.endAngle) * r };
    const twoPi = Math.PI * 2;
    const span = ent.ccw
      ? ((ent.endAngle - ent.startAngle) % twoPi + twoPi) % twoPi
      : ((ent.startAngle - ent.endAngle) % twoPi + twoPi) % twoPi;
    const largeArc = span > Math.PI ? 1 : 0;
    const sweep = ent.ccw ? 0 : 1;
    const d = `M ${p1.x} ${p1.y} A ${r} ${r} 0 ${largeArc} ${sweep} ${p2.x} ${p2.y}`;
    return (
      <>
        <path d={d} {...common} />
        <circle cx={c.x} cy={c.y} r={3} fill="#0b0f17" stroke={stroke} strokeWidth={1.5} />
      </>
    );
  }
  if (ent.type === 'ellipse') {
    const c = s(ent.center);
    const rx = Math.max(2, ent.rx * camera.zoom);
    const ry = Math.max(2, ent.ry * camera.zoom);
    const deg = (-ent.rotation * 180) / Math.PI;
    return <ellipse cx={c.x} cy={c.y} rx={rx} ry={ry} transform={`rotate(${deg} ${c.x} ${c.y})`} {...common} />;
  }
  if (ent.type === 'point' || ent.type === 'text') {
    const p = s(ent.position);
    return (
      <rect
        x={p.x - 10}
        y={p.y - 10}
        width={20}
        height={20}
        rx={3}
        fill="rgba(45,212,191,0.1)"
        stroke={stroke}
        strokeWidth={1.8}
        strokeDasharray="4 3"
      />
    );
  }
  return null;
}

function toOverlayMode(mode: ViewerRibbonMode): ActiveMeasureOverlayMode {
  if (mode === 'measure_distance') return 'distance';
  if (mode === 'measure_polyline') return 'polyline_distance';
  if (mode === 'measure_area') return 'area';
  if (mode === 'measure_angle') return 'angle';
  if (mode === 'measure_radius') return 'radius';
  if (mode === 'calibrate') return 'calibrate';
  return null;
}

export const CadMasterViewer: React.FC<CadMasterViewerProps> = ({ onExitToStudio }) => {
  const [doc, setDoc] = useState<ViewerDocument>(() => createSampleViewerDocument());
  const [visibleLayerIds, setVisibleLayerIds] = useState<Set<string>>(
    () => new Set(doc.layers.map((l) => l.id))
  );
  const [camera, setCamera] = useState<ViewerCamera>({ centerX: 80, centerY: 40, zoom: 5 });
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 600 });
  const [interactionMode, setInteractionMode] = useState<ViewerRibbonMode>('select');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [snapConfig, setSnapConfig] = useState<ExtendedSnapConfig>(DEFAULT_EXTENDED_SNAP);
  const [snapResult, setSnapResult] = useState<ExtendedSnapResult | null>(null);
  const [cursorWorld, setCursorWorld] = useState<ViewerPoint | null>(null);
  const [activePoints, setActivePoints] = useState<ViewerPoint[]>([]);
  const [calibrationPoints, setCalibrationPoints] = useState<ViewerPoint[]>([]);
  const [hoveredCircleOrArc, setHoveredCircleOrArc] = useState<
    Extract<ViewerEntity, { type: 'circle' | 'arc' }> | null
  >(null);
  const [measurements, setMeasurements] = useState<ViewerMeasureItem[]>([]);
  const [unitSettings, setUnitSettings] = useState<MeasureUnitSettings>(() => {
    const fileUnit = normalizeDrawingUnit(doc.units);
    return {
      fileUnit,
      displayUnit: fileUnit,
      decimals: 2,
      calibratedScale: null,
    };
  });
  const [layout, setLayout] = useState<ViewerLayoutState>(() => {
    const loaded = loadViewerLayout();
    const ids: ViewerPanelId[] = ['layers', 'properties', 'measurements'];
    const hasExpandedRight = ids.some(
      (id) => loaded.panels[id].open && loaded.panels[id].dock === 'right' && !loaded.panels[id].autoHide
    );
    if (hasExpandedRight) return loaded;
    const candidate = ids.find((id) => loaded.panels[id].open && loaded.panels[id].dock === 'right') ?? 'layers';
    return updateViewerPanel(loaded, candidate, { open: true, dock: 'right', autoHide: false });
  });
  const [activeSheet, setActiveSheet] = useState<ViewerSheetTab>('model');
  const [parsing, setParsing] = useState<ViewerParseProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [commandLog, setCommandLog] = useState<string>(
    'Ready. Open a DWG/DXF file, select an object, or use the Measure tools.'
  );
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [acksOpen, setAcksOpen] = useState(false);
  const [viewerAutoHideId, setViewerAutoHideId] = useState<ViewerPanelId | null>(null);
  const [viewerAutoHidePinnedClick, setViewerAutoHidePinnedClick] = useState(false);
  const viewerAutoHideTimerRef = useRef<number | null>(null);
  const viewerIntentTimerRef = useRef<number | null>(null);
  const viewerCollapseTimerRef = useRef<number | null>(null);
  const viewerOverlayExitTimerRef = useRef<number | null>(null);
  const lastViewerRightIdRef = useRef<ViewerPanelId>('layers');
  const [renderedViewerOverlayId, setRenderedViewerOverlayId] = useState<ViewerPanelId | null>(null);
  const [viewerOverlayExiting, setViewerOverlayExiting] = useState(false);
  const [displayedViewerRightId, setDisplayedViewerRightId] = useState<ViewerPanelId | null>(() => {
    const ids: ViewerPanelId[] = ['layers', 'properties', 'measurements'];
    return ids.find((id) => layout.panels[id].open && layout.panels[id].dock === 'right' && !layout.panels[id].autoHide) ?? null;
  });
  const [isViewerRightExpanded, setIsViewerRightExpanded] = useState<boolean>(() => {
    const ids: ViewerPanelId[] = ['layers', 'properties', 'measurements'];
    return ids.some((id) => layout.panels[id].open && layout.panels[id].dock === 'right' && !layout.panels[id].autoHide);
  });
  useEffect(() => {
    return () => {
      if (viewerAutoHideTimerRef.current !== null) {
        window.clearTimeout(viewerAutoHideTimerRef.current);
      }
      if (viewerIntentTimerRef.current !== null) {
        window.clearTimeout(viewerIntentTimerRef.current);
      }
      if (viewerCollapseTimerRef.current !== null) {
        window.clearTimeout(viewerCollapseTimerRef.current);
      }
      if (viewerOverlayExitTimerRef.current !== null) {
        window.clearTimeout(viewerOverlayExitTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    if (!viewerAutoHideId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewerAutoHideId(null);
        setViewerAutoHidePinnedClick(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewerAutoHideId]);
  const [backdrop, setBackdrop] = useState<'dark' | 'light'>(() => {
    try {
      const v = typeof window !== 'undefined' ? window.localStorage.getItem('cadmaster_viewer_backdrop_v1') : null;
      return v === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const toggleBackdrop = useCallback(() => {
    setBackdrop((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('cadmaster_viewer_backdrop_v1', next);
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);
  const [uiOverride, setUiOverride] = useState<'auto' | 'touch' | 'desktop'>('auto');
  const [autoIsTouch, setAutoIsTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return detectTouchViewerLayout({
      width: window.innerWidth,
      coarsePointer: window.matchMedia?.('(pointer: coarse)')?.matches ?? false,
      search: window.location.search,
    });
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncLayout = () => {
      setAutoIsTouch(
        detectTouchViewerLayout({
          width: window.innerWidth,
          coarsePointer: window.matchMedia?.('(pointer: coarse)')?.matches ?? false,
          search: window.location.search,
        })
      );
    };
    window.addEventListener('resize', syncLayout);
    window.addEventListener('orientationchange', syncLayout);
    return () => {
      window.removeEventListener('resize', syncLayout);
      window.removeEventListener('orientationchange', syncLayout);
    };
  }, []);

  const isTouchMode = uiOverride === 'touch' || (uiOverride === 'auto' && autoIsTouch);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterY: number;
  } | null>(null);
  const spaceHeldRef = useRef(false);

  useEffect(() => {
    saveViewerLayout(layout);
  }, [layout]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setCommandLog(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  }, []);

  const comingSoon = useCallback(
    (feature: string) => showToast(`${feature} — Coming soon`),
    [showToast]
  );

  const overlayMode = toOverlayMode(interactionMode);
  const isMeasurePickMode = overlayMode !== null;

  const fitExtents = useCallback((targetDoc: ViewerDocument, explicitW?: number, explicitH?: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    const w = explicitW || rect?.width || (typeof window !== 'undefined' ? window.innerWidth : 960);
    const h = explicitH || rect?.height || (typeof window !== 'undefined' ? window.innerHeight : 600);
    setViewportSize({ w, h });
    setCamera(computeZoomExtentsCamera(targetDoc.bbox, w, h, 0.84));
  }, []);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ w: rect.width, h: rect.height });
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => fitExtents(doc));
    return () => cancelAnimationFrame(raf);
  }, [doc, fitExtents]);

  // Render untouched Phase 1 CAD canvas; all Step 3 measurements & 4 snap markers draw in ViewerMeasurementOverlay
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderViewerScene(canvas, {
      doc,
      camera,
      visibleLayerIds,
      snapResult: null,
      activeMeasureKind: null,
      activeMeasurePoints: [],
      cursorWorld: null,
      measurements: [],
      backdrop,
    });
  }, [doc, camera, visibleLayerIds, viewportSize, backdrop]);

  const finishMultiPoint = useCallback(() => {
    if (interactionMode === 'measure_polyline' && activePoints.length >= 2) {
      const item = createPolylineDistanceMeasurement(activePoints);
      setMeasurements((prev) => [item, ...prev]);
      setCommandLog(`Polyline Distance: ${formatLengthValue(item.rawLength, unitSettings)} (${item.rawSegments.length} segments)`);
      setActivePoints([]);
    } else if (interactionMode === 'measure_area' && activePoints.length >= 3) {
      const item = createAreaMeasurement(activePoints);
      setMeasurements((prev) => [item, ...prev]);
      setCommandLog(
        `Area: ${formatAreaValue(item.rawArea, unitSettings)} · Perimeter ${formatLengthValue(item.rawPerimeter, unitSettings)}`
      );
      setActivePoints([]);
    }
  }, [activePoints, interactionMode, unitSettings]);

  const applyNewDocument = useCallback((nextDoc: ViewerDocument, message: string) => {
    const detectedUnit = normalizeDrawingUnit(nextDoc.units);
    setDoc(nextDoc);
    setVisibleLayerIds(new Set(nextDoc.layers.filter((l) => l.visible).map((l) => l.id)));
    setUnitSettings((prev) => ({
      fileUnit: detectedUnit,
      displayUnit: detectedUnit,
      decimals: prev.decimals,
      calibratedScale: null,
    }));
    setSelectedEntityId(null);
    setMeasurements([]);
    setActivePoints([]);
    setCalibrationPoints([]);
    setHoveredCircleOrArc(null);
    setActiveSheet('model');
    setInteractionMode('select');
    setCommandLog(message);
  }, []);

  const handleOpenFile = useCallback(async (file: File) => {
    setErrorMsg(null);
    setParsing({ stage: 'reading', label: `Opening "${file.name}"...`, percent: 5 });
    setCommandLog(`Opening "${file.name}" (read-only)...`);
    try {
      const parsed = await parseDrawingFile(file, (p) => setParsing(p));
      setParsing(null);
      applyNewDocument(
        parsed,
        `Opened ${parsed.filename} — ${parsed.entities.length.toLocaleString()} entities, units: ${normalizeDrawingUnit(parsed.units)} (Read-Only).`
      );
    } catch (err) {
      setParsing(null);
      const msg = err instanceof Error ? err.message : 'Unable to parse drawing file.';
      setErrorMsg(msg);
      setCommandLog(`Error: ${msg}`);
    }
  }, [applyNewDocument]);

  const handleResetSample = useCallback(() => {
    applyNewDocument(createSampleViewerDocument(), 'Loaded sample blueprint.');
  }, [applyNewDocument]);

  const handleZoomBy = useCallback((factor: number) => {
    setCamera((prev) => ({
      ...prev,
      zoom: Math.max(1e-5, Math.min(1e5, prev.zoom * factor)),
    }));
  }, []);

  const setMode = useCallback((mode: ViewerRibbonMode) => {
    setInteractionMode(mode);
    setActivePoints([]);
    setHoveredCircleOrArc(null);
    if (mode !== 'calibrate') setCalibrationPoints([]);
    if (mode === 'select' || mode === 'pan') setSnapResult(null);
    if (
      mode === 'measure_distance' ||
      mode === 'measure_polyline' ||
      mode === 'measure_area' ||
      mode === 'measure_angle' ||
      mode === 'measure_radius' ||
      mode === 'calibrate'
    ) {
      setLayout((prev) => updateViewerPanel(prev, 'measurements', { open: true }));
    }
    const labels: Record<ViewerRibbonMode, string> = {
      select: 'Select: Click an object to view properties. Space+drag or middle-drag to pan.',
      pan: 'Pan: Drag canvas to move view. Scroll wheel to zoom.',
      measure_distance: 'Distance: Pick start and end points (snapping active). Esc cancels.',
      measure_polyline: 'Continuous Distance: Pick points in sequence. Double-click or Enter finishes. Esc cancels.',
      measure_area: 'Area & Perimeter: Pick 3+ vertices. Double-click or Enter closes. Esc cancels.',
      measure_angle: 'Angle: Pick first ray point, then vertex, then second ray point. Esc cancels.',
      measure_radius: 'Radius / Diameter: Click any circle or arc to measure R and Ø. Esc cancels.',
      calibrate: 'Calibrate Scale: Pick two known points, then enter the real-world length. Esc cancels.',
    };
    setCommandLog(labels[mode]);
  }, []);

  const togglePanel = useCallback((id: ViewerPanelId) => {
    setLayout((prev) => updateViewerPanel(prev, id, { open: !prev.panels[id].open }));
  }, []);

  const setPanelDock = useCallback((id: ViewerPanelId, dock: ViewerPanelDock) => {
    setLayout((prev) => updateViewerPanel(prev, id, { dock, open: true }));
  }, []);

  const resetLayout = useCallback(() => {
    setLayout(createDefaultViewerLayout());
    showToast('Panel layout reset to default.');
  }, [showToast]);

  const handleExportCsv = useCallback(() => {
    if (measurements.length === 0) {
      showToast('No measurements to export yet.');
      return;
    }
    downloadMeasurementsCsv(measurements, unitSettings, doc.filename);
    showToast(`Exported ${measurements.length} measurements to CSV.`);
  }, [doc.filename, measurements, showToast, unitSettings]);

  const handleCommandLine = useCallback(
    (raw: string) => {
      const cmd = raw.trim().toUpperCase();
      if (cmd === 'OPEN' || cmd === 'O') fileInputRef.current?.click();
      else if (cmd === 'PAN' || cmd === 'P') setMode('pan');
      else if (cmd === 'SELECT' || cmd === 'S' || cmd === 'SEL') setMode('select');
      else if (cmd === 'ZE' || cmd === 'EXTENTS' || cmd === 'ZOOM E' || cmd === 'Z') {
        fitExtents(doc);
        setCommandLog('Zoom Extents applied.');
      } else if (cmd === 'ZOOM IN' || cmd === 'ZI' || cmd === '+') {
        handleZoomBy(1.35);
      } else if (cmd === 'ZOOM OUT' || cmd === 'ZO' || cmd === '-') {
        handleZoomBy(1 / 1.35);
      } else if (cmd === 'DIST' || cmd === 'DISTANCE' || cmd === 'DI') setMode('measure_distance');
      else if (cmd === 'PLDIST' || cmd === 'POLYLINE' || cmd === 'CHAIN') setMode('measure_polyline');
      else if (cmd === 'AREA' || cmd === 'AA') setMode('measure_area');
      else if (cmd === 'ANGLE' || cmd === 'ANG') setMode('measure_angle');
      else if (cmd === 'RADIUS' || cmd === 'RAD' || cmd === 'DIA' || cmd === 'DIAMETER') setMode('measure_radius');
      else if (cmd === 'CAL' || cmd === 'CALIBRATE') setMode('calibrate');
      else if (cmd === 'CSV' || cmd === 'EXPORTCSV') handleExportCsv();
      else if (cmd === 'LAYERS' || cmd === 'LA' || cmd === 'LAYER') togglePanel('layers');
      else if (cmd === 'PROPERTIES' || cmd === 'PROP' || cmd === 'PR') togglePanel('properties');
      else if (cmd === 'MEASURE' || cmd === 'MEASUREMENTS') togglePanel('measurements');
      else if (cmd === 'RESETLAYOUT') resetLayout();
      else if (cmd === 'CLEAR') {
        setMeasurements([]);
        setSelectedEntityId(null);
        setActivePoints([]);
        setCalibrationPoints([]);
        setCommandLog('Cleared selection and measurements.');
      } else if (cmd === 'HELP' || cmd === '?') {
        setCommandLog('OPEN, PAN, SELECT, ZE, DIST, PLDIST, AREA, ANGLE, RADIUS, CALIBRATE, CSV, LAYERS, PROPERTIES, CLEAR, RESETLAYOUT');
      } else if (cmd === 'SAVE' || cmd === 'PRINT' || cmd === 'PLOT' || cmd === 'EXPORT') {
        comingSoon(cmd);
      } else {
        setCommandLog(`Unknown command "${raw}". Type HELP for available commands.`);
      }
    },
    [comingSoon, doc, fitExtents, handleExportCsv, handleZoomBy, resetLayout, setMode, togglePanel]
  );

  // Keyboard shortcuts (Esc cancels active command)
  useEffect(() => {
    const isInputFocused = () => {
      const tag = document.activeElement?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (e.key === 'Escape') {
        setActivePoints([]);
        setCalibrationPoints([]);
        setHoveredCircleOrArc(null);
        setSnapResult(null);
        setSelectedEntityId(null);
        setInteractionMode('select');
        setCommandLog('Command cancelled.');
        return;
      }
      if (isInputFocused()) return;
      if (e.code === 'Space') spaceHeldRef.current = true;
      if (e.key === 'Enter' && activePoints.length >= 2) {
        finishMultiPoint();
      } else if (e.key === '+') {
        handleZoomBy(1.25);
      } else if (e.key === '-') {
        handleZoomBy(1 / 1.25);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activePoints.length, finishMultiPoint, handleZoomBy]);

  const updatePointerWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const worldPt = screenToWorld(sx, sy, camera, rect.width, rect.height);
      setCursorWorld(worldPt);

      if (interactionMode === 'measure_radius') {
        setSnapResult(null);
        const pickTol = 12 / Math.max(1e-5, camera.zoom);
        const hit = pickViewerEntity(worldPt, doc.entities, visibleLayerIds, pickTol);
        if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
          setHoveredCircleOrArc(hit);
        } else {
          setHoveredCircleOrArc(null);
        }
        return worldPt;
      }

      setHoveredCircleOrArc(null);
      if (isMeasurePickMode) {
        const pickTolWorld = 16 / Math.max(1e-5, camera.zoom);
        const snap = findViewerSnapExtended(worldPt, doc.entities, visibleLayerIds, snapConfig, pickTolWorld);
        setSnapResult(snap);
        return snap?.point || worldPt;
      }
      setSnapResult(null);
      return worldPt;
    },
    [camera, doc.entities, interactionMode, isMeasurePickMode, snapConfig, visibleLayerIds]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const isPanGesture = e.button === 1 || spaceHeldRef.current || interactionMode === 'pan';
    if (isPanGesture) {
      panDragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        startCenterX: camera.centerX,
        startCenterY: camera.centerY,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;

    if (interactionMode === 'select') {
      const worldPt = updatePointerWorld(e.clientX, e.clientY);
      if (!worldPt) return;
      const pickTol = 10 / Math.max(1e-5, camera.zoom);
      const hit = pickViewerEntity(worldPt, doc.entities, visibleLayerIds, pickTol);
      if (hit) {
        setSelectedEntityId(hit.id);
        setLayout((prev) => updateViewerPanel(prev, 'properties', { open: true }));
        setCommandLog(`Selected ${hit.type} (${hit.id}).`);
      } else {
        setSelectedEntityId(null);
        setCommandLog('Selection cleared.');
      }
      return;
    }

    if (interactionMode === 'measure_radius') {
      const worldPt = updatePointerWorld(e.clientX, e.clientY);
      if (!worldPt) return;
      const pickTol = 14 / Math.max(1e-5, camera.zoom);
      const hit = pickViewerEntity(worldPt, doc.entities, visibleLayerIds, pickTol);
      if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
        const item = createRadiusMeasurement(hit, worldPt);
        setMeasurements((prev) => [item, ...prev]);
        setCommandLog(
          `Radius: ${formatLengthValue(item.rawLength, unitSettings)} · Ø ${formatLengthValue(item.diameter || 0, unitSettings)}`
        );
      } else {
        showToast('Click directly on a circle or arc rim.');
      }
      return;
    }

    const picked = updatePointerWorld(e.clientX, e.clientY);
    if (!picked) return;

    if (interactionMode === 'calibrate') {
      if (calibrationPoints.length < 2) {
        const nextPts = [...calibrationPoints, picked];
        setCalibrationPoints(nextPts);
        setCommandLog(
          nextPts.length === 1
            ? 'Calibration: Click the second point.'
            : 'Calibration: Enter the real-world length in the Measurements panel and click Apply.'
        );
      }
      return;
    }

    if (interactionMode === 'measure_distance') {
      if (activePoints.length === 1) {
        const item = createDistanceMeasurement(activePoints[0], picked);
        setMeasurements((prev) => [item, ...prev]);
        setCommandLog(`Distance: ${formatLengthValue(item.rawLength, unitSettings)}`);
        setActivePoints([]);
      } else {
        setActivePoints([picked]);
        setCommandLog('Distance: Pick second point (Esc cancels).');
      }
    } else if (interactionMode === 'measure_polyline') {
      setActivePoints((prev) => [...prev, picked]);
      setCommandLog(`Polyline Distance: ${activePoints.length + 1} points — click more, or double-click / Enter to finish.`);
    } else if (interactionMode === 'measure_area') {
      setActivePoints((prev) => [...prev, picked]);
      setCommandLog(`Area: ${activePoints.length + 1} vertices — min 3, double-click / Enter to close.`);
    } else if (interactionMode === 'measure_angle') {
      if (activePoints.length === 2) {
        const item = createAngleMeasurement(activePoints[0], activePoints[1], picked);
        setMeasurements((prev) => [item, ...prev]);
        setCommandLog(`Angle: ${formatAngleDeg(item.angleDeg, Math.min(2, unitSettings.decimals))}`);
        setActivePoints([]);
      } else {
        setActivePoints((prev) => [...prev, picked]);
        setCommandLog(
          activePoints.length === 0
            ? 'Angle: Pick the vertex (corner) point.'
            : 'Angle: Pick the third point on the second ray.'
        );
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panDragRef.current?.active) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setCamera((prev) => ({
        ...prev,
        centerX: panDragRef.current!.startCenterX - dx / prev.zoom,
        centerY: panDragRef.current!.startCenterY + dy / prev.zoom,
      }));
      return;
    }
    updatePointerWorld(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    panDragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const before = screenToWorld(sx, sy, camera, rect.width, rect.height);
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    const nextZoom = Math.max(1e-5, Math.min(1e5, camera.zoom * factor));
    setCamera({
      zoom: nextZoom,
      centerX: before.x - (sx - rect.width * 0.5) / nextZoom,
      centerY: before.y + (sy - rect.height * 0.5) / nextZoom,
    });
  };

  const handleDoubleClick = () => {
    if (
      (interactionMode === 'measure_area' && activePoints.length >= 3) ||
      (interactionMode === 'measure_polyline' && activePoints.length >= 2)
    ) {
      finishMultiPoint();
    }
  };

  const toggleLayer = useCallback((id: string) => {
    setVisibleLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectedEntity = useMemo(() => {
    if (!selectedEntityId) return null;
    const ent = doc.entities.find((e) => e.id === selectedEntityId) || null;
    return ent && visibleLayerIds.has(ent.layerId) ? ent : null;
  }, [doc.entities, selectedEntityId, visibleLayerIds]);

  const visibleCount = useMemo(() => {
    let n = 0;
    for (const ent of doc.entities) if (visibleLayerIds.has(ent.layerId)) n++;
    return n;
  }, [doc.entities, visibleLayerIds]);

  const calibrationRawDistance =
    calibrationPoints.length === 2
      ? Math.hypot(
          calibrationPoints[1].x - calibrationPoints[0].x,
          calibrationPoints[1].y - calibrationPoints[0].y
        )
      : null;

  const panelsOpen: Record<ViewerPanelId, boolean> = {
    layers: layout.panels.layers.open,
    properties: layout.panels.properties.open,
    measurements: layout.panels.measurements.open,
  };

  const renderPanelContent = (id: ViewerPanelId) => {
    if (id === 'layers') {
      return (
        <ViewerLayersPanel
          layers={doc.layers}
          visibleLayerIds={visibleLayerIds}
          onToggleLayer={toggleLayer}
          onShowAll={() => setVisibleLayerIds(new Set(doc.layers.map((l) => l.id)))}
          onHideAll={() => setVisibleLayerIds(new Set())}
        />
      );
    }
    if (id === 'properties') {
      return (
        <ViewerPropertiesPanel
          doc={doc}
          selectedEntity={selectedEntity}
          onClearSelection={() => setSelectedEntityId(null)}
          onSelectMode={() => setMode('select')}
        />
      );
    }
    return (
      <ViewerMeasurementsPanel
        measurements={measurements}
        unitSettings={unitSettings}
        isCalibrating={interactionMode === 'calibrate'}
        calibrationPointCount={calibrationPoints.length}
        calibrationRawDistance={calibrationRawDistance}
        onChangeUnit={(u: ViewerUnit) =>
          setUnitSettings((prev) => ({ ...prev, displayUnit: u }))
        }
        onChangeDecimals={(d) =>
          setUnitSettings((prev) => ({ ...prev, decimals: d }))
        }
        onStartCalibrate={() => setMode('calibrate')}
        onCancelCalibrate={() => setMode('select')}
        onApplyCalibration={(realLen) => {
          if (calibrationPoints.length < 2) return;
          const scale = computeCalibrationScale(calibrationPoints[0], calibrationPoints[1], realLen);
          if (!scale) {
            showToast('Invalid calibration points — pick two distinct points.');
            return;
          }
          setUnitSettings((prev) => ({ ...prev, calibratedScale: scale }));
          setCalibrationPoints([]);
          setInteractionMode('measure_distance');
          showToast(`Calibrated scale applied (${realLen} ${unitSettings.displayUnit}).`);
        }}
        onResetCalibration={() => {
          setUnitSettings((prev) => ({ ...prev, calibratedScale: null }));
          showToast(`Calibration reset to file units (${unitSettings.fileUnit}).`);
        }}
        onDelete={(idToDel) =>
          setMeasurements((prev) => prev.filter((item) => item.id !== idToDel))
        }
        onClearAll={() => {
          setMeasurements([]);
          showToast('Cleared all measurements.');
        }}
        onExportCsv={handleExportCsv}
      />
    );
  };

  const toggleViewerPanelAutoHide = (id: ViewerPanelId) => {
    if (viewerAutoHideTimerRef.current !== null) {
      window.clearTimeout(viewerAutoHideTimerRef.current);
      viewerAutoHideTimerRef.current = null;
    }
    const target = layout.panels[id];
    const nextIds: ViewerPanelId[] = ['layers', 'properties', 'measurements'];
    if (target.autoHide || target.dock !== 'right') {
      // Turn Auto-Hide OFF and pin strictly this single panel open
      setLayout((prev) => {
        let next = prev;
        for (const pid of nextIds) {
          if (pid === id) {
            next = updateViewerPanel(next, pid, { open: true, dock: 'right', autoHide: false });
          } else if (next.panels[pid].open && next.panels[pid].dock === 'right') {
            next = updateViewerPanel(next, pid, { autoHide: true });
          }
        }
        return next;
      });
      setViewerAutoHideId(null);
      setViewerAutoHidePinnedClick(false);
    } else {
      // Turn Auto-Hide ON: keep panel open until cursor leaves to the canvas (matching video 00:17->00:21)
      lastViewerRightIdRef.current = id;
      setLayout((prev) => {
        let next = prev;
        for (const pid of nextIds) {
          if (next.panels[pid].open && next.panels[pid].dock === 'right') {
            next = updateViewerPanel(next, pid, { autoHide: true });
          }
        }
        return next;
      });
      setViewerAutoHideId(id);
      setViewerAutoHidePinnedClick(false);
    }
  };

  const renderPanel = (id: ViewerPanelId, forceVisible = false) => {
    const p = layout.panels[id];
    if (!forceVisible && !p.open) return null;
    const icon =
      id === 'layers' ? (
        <ViewerLayersIcon size={13} />
      ) : id === 'properties' ? (
        <ViewerPropertiesIcon size={13} />
      ) : (
        <ViewerMeasureListIcon size={13} />
      );
    const badge =
      id === 'layers'
        ? String(doc.layers.length)
        : id === 'measurements'
          ? String(measurements.length)
          : undefined;
    return (
      <ViewerDockPanel
        key={id}
        panel={p}
        icon={icon}
        badgeText={badge}
        onDockChange={(dock) => {
          setPanelDock(id, dock);
          if (dock === 'float') {
            setLayout((prev) => updateViewerPanel(prev, id, { autoHide: false }));
          }
          if (viewerAutoHideId === id) setViewerAutoHideId(null);
        }}
        onToggleAutoHide={() => toggleViewerPanelAutoHide(id)}
        onClose={() => {
          setLayout((prev) => {
            let next = updateViewerPanel(prev, id, { open: false });
            const hasExpandedRight = (['layers', 'properties', 'measurements'] as ViewerPanelId[]).some(
              (pid) => next.panels[pid].open && next.panels[pid].dock === 'right' && !next.panels[pid].autoHide
            );
            if (!hasExpandedRight) {
              const fallback = (['layers', 'properties', 'measurements'] as ViewerPanelId[]).find(
                (pid) => pid !== id && next.panels[pid].open && next.panels[pid].dock === 'right'
              ) ?? (id === 'layers' ? 'properties' : 'layers');
              next = updateViewerPanel(next, fallback, { open: true, dock: 'right', autoHide: false });
            }
            return next;
          });
          if (viewerAutoHideId === id) setViewerAutoHideId(null);
        }}
        onMoveFloat={(x, y) =>
          setLayout((prev) => updateViewerPanel(prev, id, { floatX: x, floatY: y }))
        }
        onFocus={() => setLayout((prev) => bringViewerPanelToFront(prev, id))}
      >
        {renderPanelContent(id)}
      </ViewerDockPanel>
    );
  };

  const leftPanels = (['layers', 'properties', 'measurements'] as ViewerPanelId[])
    .filter((id) => layout.panels[id].open && layout.panels[id].dock === 'left')
    .sort((a, b) => layout.panels[a].order - layout.panels[b].order);

  const rightPanels = (['layers', 'properties', 'measurements'] as ViewerPanelId[])
    .filter((id) => layout.panels[id].open && layout.panels[id].dock === 'right' && !layout.panels[id].autoHide)
    .sort((a, b) => layout.panels[a].order - layout.panels[b].order)
    .slice(0, 1);

  const rightAutoHidePanels = (['layers', 'properties', 'measurements'] as ViewerPanelId[])
    .filter((id) => layout.panels[id].open && layout.panels[id].dock === 'right' && Boolean(layout.panels[id].autoHide))
    .sort((a, b) => layout.panels[a].order - layout.panels[b].order);

  if (viewerAutoHideId && rightAutoHidePanels.includes(viewerAutoHideId)) {
    lastViewerRightIdRef.current = viewerAutoHideId;
  } else if (rightPanels.length > 0) {
    lastViewerRightIdRef.current = rightPanels[0];
  } else if (rightAutoHidePanels.length > 0 && !rightAutoHidePanels.includes(lastViewerRightIdRef.current)) {
    lastViewerRightIdRef.current = rightAutoHidePanels[0];
  }

  const viewerAutoHideOn = rightPanels.length === 0;
  const activeViewerRightId: ViewerPanelId | null = rightPanels[0] ?? null;

  useEffect(() => {
    if (viewerCollapseTimerRef.current !== null) {
      window.clearTimeout(viewerCollapseTimerRef.current);
      viewerCollapseTimerRef.current = null;
    }
    if (activeViewerRightId) {
      const wasHidden = !displayedViewerRightId;
      setDisplayedViewerRightId(activeViewerRightId);
      if (wasHidden) {
        setIsViewerRightExpanded(false);
        const raf = window.requestAnimationFrame(() => setIsViewerRightExpanded(true));
        return () => window.cancelAnimationFrame(raf);
      }
      setIsViewerRightExpanded(true);
      return undefined;
    }
    if (displayedViewerRightId) {
      setIsViewerRightExpanded(false);
      viewerCollapseTimerRef.current = window.setTimeout(() => {
        viewerCollapseTimerRef.current = null;
        setDisplayedViewerRightId(null);
      }, 240);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeViewerRightId]);

  const renderedViewerRightId = activeViewerRightId ?? displayedViewerRightId;

  useEffect(() => {
    if (viewerOverlayExitTimerRef.current !== null) {
      window.clearTimeout(viewerOverlayExitTimerRef.current);
      viewerOverlayExitTimerRef.current = null;
    }
    if (viewerAutoHideOn && viewerAutoHideId) {
      setRenderedViewerOverlayId(viewerAutoHideId);
      setViewerOverlayExiting(false);
      return;
    }
    if (renderedViewerOverlayId) {
      setViewerOverlayExiting(true);
      viewerOverlayExitTimerRef.current = window.setTimeout(() => {
        viewerOverlayExitTimerRef.current = null;
        setRenderedViewerOverlayId(null);
        setViewerOverlayExiting(false);
      }, 190);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerAutoHideOn, viewerAutoHideId]);

  const floatPanels = (['layers', 'properties', 'measurements'] as ViewerPanelId[]).filter(
    (id) => layout.panels[id].open && layout.panels[id].dock === 'float'
  );

  const handleViewerStripClick = (id: ViewerPanelId) => {
    if (viewerAutoHideTimerRef.current !== null) {
      window.clearTimeout(viewerAutoHideTimerRef.current);
      viewerAutoHideTimerRef.current = null;
    }
    if (viewerIntentTimerRef.current !== null) {
      window.clearTimeout(viewerIntentTimerRef.current);
      viewerIntentTimerRef.current = null;
    }
    setViewerAutoHideId(null);
    setViewerAutoHidePinnedClick(false);
    lastViewerRightIdRef.current = id;
    setLayout((prev) => {
      const cur = prev.panels[id];
      const isExpandedNow = Boolean(cur.open && cur.dock === 'right' && !cur.autoHide);
      let next = prev;
      for (const pid of ['layers', 'properties', 'measurements'] as ViewerPanelId[]) {
        if (isExpandedNow) {
          // Clicking the expanded panel icon smoothly collapses it
          if (next.panels[pid].open && next.panels[pid].dock === 'right') {
            next = updateViewerPanel(next, pid, { autoHide: true });
          }
        } else if (pid === id) {
          // Clicking a collapsed/other icon smoothly expands strictly that single panel
          next = updateViewerPanel(next, pid, { open: true, dock: 'right', autoHide: false });
        } else if (next.panels[pid].open && next.panels[pid].dock === 'right') {
          next = updateViewerPanel(next, pid, { autoHide: true });
        }
      }
      return next;
    });
  };

  const handleViewerStripHoverEnter = (id: ViewerPanelId) => {
    // Never expand a second panel on the right while a pinned panel is open
    if (!viewerAutoHideOn) return;
    if (viewerAutoHideTimerRef.current !== null) {
      window.clearTimeout(viewerAutoHideTimerRef.current);
      viewerAutoHideTimerRef.current = null;
    }
    if (viewerIntentTimerRef.current !== null) {
      window.clearTimeout(viewerIntentTimerRef.current);
      viewerIntentTimerRef.current = null;
    }
    lastViewerRightIdRef.current = id;
    setViewerAutoHideId((prev) => (prev && viewerAutoHidePinnedClick ? prev : id));
  };

  const handleViewerStripHoverLeave = (id: ViewerPanelId) => {
    if (viewerIntentTimerRef.current !== null) {
      window.clearTimeout(viewerIntentTimerRef.current);
      viewerIntentTimerRef.current = null;
    }
    if (viewerAutoHideTimerRef.current !== null) {
      window.clearTimeout(viewerAutoHideTimerRef.current);
    }
    viewerAutoHideTimerRef.current = window.setTimeout(() => {
      viewerAutoHideTimerRef.current = null;
      setViewerAutoHideId((prev) => (prev === id && !viewerAutoHidePinnedClick ? null : prev));
    }, 260);
  };

  const StdBtn: React.FC<{
    title: string;
    active?: boolean;
    soon?: boolean;
    icon: React.ReactNode;
    onClick: () => void;
  }> = ({ title, active, soon, icon, onClick }) => (
    <button
      type="button"
      title={soon ? `${title} — Coming soon` : title}
      aria-label={title}
      onClick={onClick}
      className={`h-7 w-7 rounded flex items-center justify-center transition-colors shrink-0 ${
        active
          ? 'bg-teal-500/20 text-teal-200 border border-teal-400/50'
          : soon
            ? 'text-slate-600 hover:text-slate-400 hover:bg-slate-800/50'
            : 'text-slate-300 hover:text-white hover:bg-slate-800'
      }`}
    >
      {icon}
    </button>
  );

  const RailBtn: React.FC<{
    title: string;
    active?: boolean;
    icon: React.ReactNode;
    onClick: () => void;
  }> = ({ title, active, icon, onClick }) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
        active
          ? 'bg-teal-500/20 text-teal-200 border border-teal-400/50'
          : 'text-slate-400 hover:text-white hover:bg-slate-800 border border-transparent'
      }`}
    >
      {icon}
    </button>
  );

  const cursorClass =
    interactionMode === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : isMeasurePickMode
        ? 'cursor-crosshair'
        : 'cursor-default';

  const snapToggleCls = (on: boolean, activeColor: string) =>
    `h-5 px-1.5 rounded text-[10px] font-medium transition-colors whitespace-nowrap ${
      snapConfig.enabled && on ? activeColor : 'text-slate-500 hover:text-slate-300'
    }`;

  if (isTouchMode) {
    return (
      <>
        <input
          ref={fileInputRef}
          type="file"
          accept=".dwg,.dxf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleOpenFile(f);
            e.target.value = '';
          }}
        />
        <CadMasterTouchViewer
          doc={doc}
          visibleLayerIds={visibleLayerIds}
          camera={camera}
          interactionMode={interactionMode}
          selectedEntityId={selectedEntityId}
          snapConfig={snapConfig}
          measurements={measurements}
          unitSettings={unitSettings}
          activePoints={activePoints}
          calibrationPoints={calibrationPoints}
          parsing={parsing}
          errorMsg={errorMsg}
          toastMsg={toastMsg}
          onCameraChange={setCamera}
          onFitExtents={(w, h) => fitExtents(doc, w, h)}
          onOpenFileClick={() => fileInputRef.current?.click()}
          onResetSample={handleResetSample}
          onSetMode={setMode}
          onToggleLayer={toggleLayer}
          onShowAllLayers={() => setVisibleLayerIds(new Set(doc.layers.map((l) => l.id)))}
          onHideAllLayers={() => setVisibleLayerIds(new Set())}
          onSelectEntity={setSelectedEntityId}
          onSnapConfigChange={setSnapConfig}
          onUnitSettingsChange={setUnitSettings}
          onActivePointsChange={setActivePoints}
          onCalibrationPointsChange={setCalibrationPoints}
          onAddMeasurement={(item) => setMeasurements((prev) => [item, ...prev])}
          onDeleteMeasurement={(id) => setMeasurements((prev) => prev.filter((m) => m.id !== id))}
          onClearMeasurements={() => {
            setMeasurements([]);
            showToast('Cleared all measurements.');
          }}
          onExportCsv={handleExportCsv}
          onDismissError={() => setErrorMsg(null)}
          onToast={showToast}
          onSwitchToDesktop={() => setUiOverride('desktop')}
          onExitToStudio={onExitToStudio}
        />
      </>
    );
  }

  return (
    <div
      className="flex flex-col w-full h-full bg-[#0b0f17] text-slate-100 select-none overflow-hidden"
      onDragOver={(e) => {
        if (e.dataTransfer?.types?.includes('Files')) {
          e.preventDefault();
          setIsDraggingFile(true);
        }
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) void handleOpenFile(file);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".dwg,.dxf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleOpenFile(f);
          e.target.value = '';
        }}
      />

      {/* 1. Windows Title Bar */}
      <header className="h-9 px-3 flex items-center justify-between gap-4 bg-[#0a0f18] border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <StudioBrandLogo size={20} />
          <span className="text-[12.5px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
            CAD Master
          </span>
          <span className="text-slate-700" aria-hidden="true">
            —
          </span>
          <span className="text-[12px] text-slate-300 truncate max-w-[340px]">
            {doc.filename}
          </span>
          <span
            title={`Original file is never modified · SHA-256: ${doc.sha256}`}
            className="hidden md:inline-flex items-center gap-1 text-[11px] text-emerald-300/90 whitespace-nowrap shrink-0 ml-1"
          >
            <ViewerShieldIcon size={12} />
            <span>Read-Only</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-6 px-2.5 rounded bg-teal-500 hover:bg-teal-400 text-[#041016] text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ViewerOpenIcon size={13} />
            <span>Open DWG/DXF</span>
          </button>
          {onExitToStudio && (
            <button
              type="button"
              onClick={onExitToStudio}
              className="h-6 px-2.5 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <ViewerStudioIcon size={13} />
              <span className="hidden sm:inline">Full Studio</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. Menu Bar */}
      <ViewerMenuBar
        panelsOpen={panelsOpen}
        ribbonCollapsed={layout.ribbonCollapsed}
        onOpenFile={() => fileInputRef.current?.click()}
        onResetSample={handleResetSample}
        onSetMode={setMode}
        onZoomIn={() => handleZoomBy(1.3)}
        onZoomOut={() => handleZoomBy(1 / 1.3)}
        onZoomExtents={() => fitExtents(doc)}
        onToggleRibbon={() =>
          setLayout((prev) => ({ ...prev, ribbonCollapsed: !prev.ribbonCollapsed }))
        }
        onTogglePanel={togglePanel}
        onResetLayout={resetLayout}
        onComingSoon={comingSoon}
        onShowShortcuts={() =>
          showToast('Shortcuts: Ctrl+O Open · Esc Cancel · Space+Drag Pan · +/- Zoom · Enter Finish Measure')
        }
        backdrop={backdrop}
        onToggleBackdrop={toggleBackdrop}
        onShowAcknowledgements={() => setAcksOpen(true)}
        onSwitchToTouch={() => setUiOverride('touch')}
        onExitToStudio={onExitToStudio}
      />

      {/* 3. Ribbon Tabs & Content */}
      <ViewerRibbon
        activeTab={layout.activeRibbonTab}
        collapsed={layout.ribbonCollapsed}
        interactionMode={interactionMode}
        panelsOpen={panelsOpen}
        onChangeTab={(tab) => setLayout((prev) => ({ ...prev, activeRibbonTab: tab }))}
        onToggleCollapse={() =>
          setLayout((prev) => ({ ...prev, ribbonCollapsed: !prev.ribbonCollapsed }))
        }
        onOpenFile={() => fileInputRef.current?.click()}
        onSetMode={setMode}
        onZoomIn={() => handleZoomBy(1.3)}
        onZoomOut={() => handleZoomBy(1 / 1.3)}
        onZoomExtents={() => fitExtents(doc)}
        onTogglePanel={togglePanel}
        onResetLayout={resetLayout}
        onExportCsv={handleExportCsv}
        onComingSoon={comingSoon}
      />

      {/* 4. Standard Toolbar */}
      <div
        role="toolbar"
        aria-label="Standard toolbar"
        className="h-9 px-2 flex items-center gap-0.5 bg-[#0f1622] border-b border-slate-800 overflow-x-auto no-scrollbar shrink-0"
      >
        <StdBtn title="Open DWG / DXF" icon={<ViewerOpenIcon size={15} />} onClick={() => fileInputRef.current?.click()} />
        <StdBtn title="Save Copy" soon icon={<ViewerSaveIcon size={15} />} onClick={() => comingSoon('Save Copy')} />
        <StdBtn title="Print / Plot" soon icon={<ViewerPrintIcon size={15} />} onClick={() => comingSoon('Print / Plot')} />
        <span className="w-px h-5 bg-slate-800 mx-1 shrink-0" />
        <StdBtn title="Undo" soon icon={<ViewerUndoIcon size={15} />} onClick={() => comingSoon('Undo')} />
        <StdBtn title="Redo" soon icon={<ViewerRedoIcon size={15} />} onClick={() => comingSoon('Redo')} />
        <span className="w-px h-5 bg-slate-800 mx-1 shrink-0" />
        <StdBtn
          title="Select Object"
          active={interactionMode === 'select'}
          icon={<ViewerSelectIcon size={15} />}
          onClick={() => setMode('select')}
        />
        <StdBtn
          title="Pan"
          active={interactionMode === 'pan'}
          icon={<ViewerPanIcon size={15} />}
          onClick={() => setMode('pan')}
        />
        <StdBtn title="Zoom In" icon={<ViewerZoomInIcon size={15} />} onClick={() => handleZoomBy(1.3)} />
        <StdBtn title="Zoom Out" icon={<ViewerZoomOutIcon size={15} />} onClick={() => handleZoomBy(1 / 1.3)} />
        <StdBtn title="Zoom Extents" icon={<ViewerExtentsIcon size={15} />} onClick={() => fitExtents(doc)} />
        <span className="w-px h-5 bg-slate-800 mx-1 shrink-0" />
        <StdBtn
          title="Measure Distance"
          active={interactionMode === 'measure_distance'}
          icon={<ViewerDistanceIcon size={15} />}
          onClick={() => setMode('measure_distance')}
        />
        <StdBtn
          title="Continuous (Polyline) Distance"
          active={interactionMode === 'measure_polyline'}
          icon={<ViewerPolylineDistIcon size={15} />}
          onClick={() => setMode('measure_polyline')}
        />
        <StdBtn
          title="Measure Area & Perimeter"
          active={interactionMode === 'measure_area'}
          icon={<ViewerAreaIcon size={15} />}
          onClick={() => setMode('measure_area')}
        />
        <StdBtn
          title="Measure Angle"
          active={interactionMode === 'measure_angle'}
          icon={<ViewerAngleIcon size={15} />}
          onClick={() => setMode('measure_angle')}
        />
        <StdBtn
          title="Measure Radius / Diameter"
          active={interactionMode === 'measure_radius'}
          icon={<ViewerRadiusIcon size={15} />}
          onClick={() => setMode('measure_radius')}
        />
        <StdBtn
          title="Calibrate Scale"
          active={interactionMode === 'calibrate'}
          icon={<ViewerCalibrateIcon size={15} />}
          onClick={() => setMode('calibrate')}
        />
        <span className="w-px h-5 bg-slate-800 mx-1 shrink-0" />
        <StdBtn
          title="Toggle Layers Panel"
          active={panelsOpen.layers}
          icon={<ViewerLayersIcon size={15} />}
          onClick={() => togglePanel('layers')}
        />
        <StdBtn
          title="Toggle Properties Panel"
          active={panelsOpen.properties}
          icon={<ViewerPropertiesIcon size={15} />}
          onClick={() => togglePanel('properties')}
        />
        <StdBtn
          title="Toggle Measurements Panel"
          active={panelsOpen.measurements}
          icon={<ViewerMeasureListIcon size={15} />}
          onClick={() => togglePanel('measurements')}
        />
      </div>

      {/* 5. Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Left Vertical Toolbar */}
        <aside
          aria-label="Left vertical toolbar"
          className="w-11 py-2 flex flex-col items-center gap-1 bg-[#0f1622] border-r border-slate-800 overflow-y-auto no-scrollbar shrink-0"
        >
          <RailBtn title="Select Object" active={interactionMode === 'select'} icon={<ViewerSelectIcon size={16} />} onClick={() => setMode('select')} />
          <RailBtn title="Pan View" active={interactionMode === 'pan'} icon={<ViewerPanIcon size={16} />} onClick={() => setMode('pan')} />
          <RailBtn title="Zoom In" icon={<ViewerZoomInIcon size={16} />} onClick={() => handleZoomBy(1.3)} />
          <RailBtn title="Zoom Out" icon={<ViewerZoomOutIcon size={16} />} onClick={() => handleZoomBy(1 / 1.3)} />
          <RailBtn title="Zoom Extents" icon={<ViewerExtentsIcon size={16} />} onClick={() => fitExtents(doc)} />

          <span className="w-5 h-px bg-slate-800 my-1 shrink-0" />

          <RailBtn title="Distance" active={interactionMode === 'measure_distance'} icon={<ViewerDistanceIcon size={16} />} onClick={() => setMode('measure_distance')} />
          <RailBtn title="Continuous Distance" active={interactionMode === 'measure_polyline'} icon={<ViewerPolylineDistIcon size={16} />} onClick={() => setMode('measure_polyline')} />
          <RailBtn title="Area & Perimeter" active={interactionMode === 'measure_area'} icon={<ViewerAreaIcon size={16} />} onClick={() => setMode('measure_area')} />
          <RailBtn title="Angle" active={interactionMode === 'measure_angle'} icon={<ViewerAngleIcon size={16} />} onClick={() => setMode('measure_angle')} />
          <RailBtn title="Radius / Diameter" active={interactionMode === 'measure_radius'} icon={<ViewerRadiusIcon size={16} />} onClick={() => setMode('measure_radius')} />
          <RailBtn title="Calibrate Scale" active={interactionMode === 'calibrate'} icon={<ViewerCalibrateIcon size={15} />} onClick={() => setMode('calibrate')} />

          <span className="w-5 h-px bg-slate-800 my-1 shrink-0" />

          <RailBtn
            title={`Endpoint Snap: ${snapConfig.enabled && snapConfig.endpoint ? 'On' : 'Off'}`}
            active={snapConfig.enabled && snapConfig.endpoint}
            icon={<ViewerSnapEndIcon size={14} />}
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, endpoint: !s.endpoint }))}
          />
          <RailBtn
            title={`Midpoint Snap: ${snapConfig.enabled && snapConfig.midpoint ? 'On' : 'Off'}`}
            active={snapConfig.enabled && snapConfig.midpoint}
            icon={<ViewerSnapMidIcon size={14} />}
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, midpoint: !s.midpoint }))}
          />
          <RailBtn
            title={`Center Snap: ${snapConfig.enabled && snapConfig.center ? 'On' : 'Off'}`}
            active={snapConfig.enabled && snapConfig.center}
            icon={<ViewerSnapCenterIcon size={14} />}
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, center: !s.center }))}
          />
          <RailBtn
            title={`Intersection Snap: ${snapConfig.enabled && snapConfig.intersection ? 'On' : 'Off'}`}
            active={snapConfig.enabled && snapConfig.intersection}
            icon={<ViewerSnapIntIcon size={14} />}
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, intersection: !s.intersection }))}
          />
        </aside>

        {/* Left Docked Panels Lane */}
        {leftPanels.length > 0 && (
          <aside className="cad-drawer-slide-left w-[272px] shrink-0 flex flex-col border-r border-slate-800 bg-[#0f1622] overflow-hidden z-20">
            {leftPanels.map((id) => renderPanel(id))}
          </aside>
        )}

        {/* Central Canvas Viewport */}
        <main
          ref={viewportRef}
          className={`flex-1 relative min-w-0 min-h-0 overflow-hidden ${backdrop === 'light' ? 'bg-[#f8fafc]' : 'bg-[#0b0f17]'}`}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            onDoubleClick={handleDoubleClick}
            className={`w-full h-full block touch-none ${cursorClass}`}
          />

          {/* Selection Highlight Overlay */}
          {selectedEntity && activeSheet === 'model' && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full z-10"
              viewBox={`0 0 ${viewportSize.w} ${viewportSize.h}`}
            >
              {renderSelectionOverlay(selectedEntity, camera, viewportSize.w, viewportSize.h)}
            </svg>
          )}

          {/* Step 3 Measurement & 4-Type OSNAP Vector Overlay */}
          {activeSheet === 'model' && (
            <ViewerMeasurementOverlay
              camera={camera}
              width={viewportSize.w}
              height={viewportSize.h}
              unitSettings={unitSettings}
              measurements={measurements}
              activeMode={overlayMode}
              activePoints={activePoints}
              calibrationPoints={calibrationPoints}
              cursorWorld={cursorWorld}
              snapResult={isMeasurePickMode ? snapResult : null}
              hoveredCircleOrArc={hoveredCircleOrArc}
            />
          )}

          {/* Layout Sheet Coming Soon View */}
          {activeSheet !== 'model' && (
            <div className="absolute inset-0 bg-[#0b0f17]/95 flex flex-col items-center justify-center p-6 text-center z-30">
              <div className="max-w-sm space-y-3">
                <h2 className="text-[16px] font-semibold text-white">
                  {activeSheet === 'layout1' ? 'Layout 1' : 'Layout 2'} — Coming soon
                </h2>
                <p className="text-[12.5px] text-slate-400 leading-relaxed">
                  Paper-space viewports and printable sheet layouts are scheduled for a future update. Switch back to Model space to view, measure, and inspect the drawing.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSheet('model')}
                  className="h-8 px-4 rounded-md bg-teal-500 hover:bg-teal-400 text-[#041016] text-[12px] font-semibold transition-colors"
                >
                  Return to Model Space
                </button>
              </div>
            </div>
          )}

          {/* Worker Progress Overlay */}
          {parsing && (
            <div className="absolute inset-0 bg-[#0b0f17]/80 backdrop-blur-xs flex items-center justify-center z-40">
              <div className="w-80 rounded-lg bg-[#111927] border border-slate-700 p-4 space-y-2.5 shadow-2xl">
                <div className="text-[12.5px] font-semibold text-white">
                  Parsing drawing in Web Worker
                </div>
                <div className="text-[11.5px] text-slate-400 truncate">{parsing.label}</div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all duration-200"
                    style={{ width: `${parsing.percent}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Error Notice */}
          {errorMsg && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-rose-950/95 border border-rose-500/50 text-[12px] text-rose-100 shadow-xl">
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-300 hover:text-white">
                <ViewerCloseIcon size={13} />
              </button>
            </div>
          )}

          {/* Toast Feedback */}
          {toastMsg && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-md bg-[#131c2b]/95 border border-slate-700 text-[11.5px] text-slate-100 shadow-xl whitespace-nowrap">
              {toastMsg}
            </div>
          )}

          {/* Drag-and-Drop Overlay */}
          {isDraggingFile && (
            <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-teal-400 bg-teal-500/10 flex items-center justify-center z-50">
              <div className="px-5 py-3 rounded-lg bg-[#0f1622] border border-teal-400/60 text-[13px] font-semibold text-teal-200 shadow-xl">
                Drop .DWG or .DXF file to open (Read-Only)
              </div>
            </div>
          )}

          {/* Sample Blueprint Notice */}
          {doc.format === 'sample' && activeSheet === 'model' && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#0f1622]/90 border border-slate-800 text-[11.5px] text-slate-300">
              <span>Demo blueprint</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-teal-300 hover:text-teal-200 font-medium underline underline-offset-2"
              >
                Open DWG / DXF
              </button>
            </div>
          )}
        </main>

        {/* Right Auto-Hide Slide-Out Overlay Drawer with smooth exit glide */}
        {renderedViewerOverlayId && (
          <div
            key={renderedViewerOverlayId}
            onMouseEnter={() => {
              if (viewerAutoHideTimerRef.current !== null) {
                window.clearTimeout(viewerAutoHideTimerRef.current);
                viewerAutoHideTimerRef.current = null;
              }
            }}
            onMouseLeave={() => handleViewerStripHoverLeave(renderedViewerOverlayId)}
            style={{ right: 40 }}
            className={`${
              viewerOverlayExiting ? 'cad-drawer-slide-out-right pointer-events-none' : 'cad-drawer-slide-right'
            } absolute top-0 bottom-0 w-[280px] flex flex-col border-l border-slate-700 bg-[#0f1622] shadow-2xl overflow-hidden z-40`}
          >
            {renderPanel(renderedViewerOverlayId, true)}
          </div>
        )}

        {/* Right Docked Panels Lane — smooth expand/collapse animation, strictly one panel at a time */}
        {renderedViewerRightId && (
          <div
            style={{
              width: isViewerRightExpanded ? 280 : 0,
              opacity: isViewerRightExpanded ? 1 : 0,
            }}
            className={`cad-panel-rail-animate h-full shrink-0 overflow-hidden z-20 ${
              isViewerRightExpanded ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <aside
              key={renderedViewerRightId}
              style={{
                width: 280,
                transform: isViewerRightExpanded ? 'translate3d(0, 0, 0)' : 'translate3d(18px, 0, 0)',
              }}
              className="cad-panel-rail-animate cad-drawer-slide-right h-full flex flex-col border-l border-slate-800 bg-[#0f1622] overflow-hidden"
            >
              {renderPanel(renderedViewerRightId, true)}
            </aside>
          </div>
        )}

        {/* Single Active Vertical Tab when collapsed (matches video 00:02, 00:14, 00:21) */}
        {!activeViewerRightId && !isViewerRightExpanded && !viewerAutoHideId && (
          <button
            type="button"
            data-viewer-single-active-tab="right"
            onMouseEnter={() => handleViewerStripHoverEnter(lastViewerRightIdRef.current)}
            onMouseLeave={() => handleViewerStripHoverLeave(lastViewerRightIdRef.current)}
            onClick={() => handleViewerStripClick(lastViewerRightIdRef.current)}
            title={`${
              lastViewerRightIdRef.current === 'layers'
                ? 'Layers'
                : lastViewerRightIdRef.current === 'properties'
                  ? 'Properties'
                  : 'Measurements'
            } — hover to preview or click to expand`}
            className="w-6 shrink-0 h-full flex flex-col items-center pt-3 border-l border-slate-800 bg-[#0f1622] text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors select-none cursor-pointer z-30"
          >
            <span
              style={{ writingMode: 'vertical-rl' }}
              className="text-[11px] font-medium tracking-[0.04em] leading-none whitespace-nowrap"
            >
              {lastViewerRightIdRef.current === 'layers'
                ? 'Layers'
                : lastViewerRightIdRef.current === 'properties'
                  ? 'Properties'
                  : 'Measurements'}
            </span>
          </button>
        )}

        {/* Sleek Right-Side Vertical Panel Icon Strip */}
        <nav
          data-viewer-panel-strip="right"
          aria-label="Viewer panels icon strip"
          className="w-10 shrink-0 h-full flex flex-col items-center py-1.5 gap-1 border-l border-slate-800 bg-[#0f1622] select-none z-30"
        >
          <button
            type="button"
            data-viewer-strip-collapse-btn="true"
            onClick={() => handleViewerStripClick(viewerAutoHideId ?? lastViewerRightIdRef.current)}
            title={viewerAutoHideOn ? 'Expand Panel' : 'Collapse Panel'}
            aria-label={viewerAutoHideOn ? 'Expand Panel' : 'Collapse Panel'}
            className="w-8 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            {viewerAutoHideOn ? (
              <ViewerChevronsLeftIcon size={15} />
            ) : (
              <ViewerChevronsRightIcon size={15} />
            )}
          </button>
          <div aria-hidden="true" className="w-5 h-px bg-slate-800 shrink-0" />

          <div className="flex flex-col items-center gap-1 flex-1 min-h-0 overflow-y-auto no-scrollbar w-full px-1">
            {(
              [
                { id: 'layers', title: 'Layers', icon: <ViewerLayersIcon size={16} /> },
                { id: 'properties', title: 'Properties', icon: <ViewerPropertiesIcon size={16} /> },
                { id: 'measurements', title: 'Measurements', icon: <ViewerMeasureListIcon size={16} /> },
              ] as Array<{ id: ViewerPanelId; title: string; icon: React.ReactNode }>
            ).map((item, idx) => {
              const p = layout.panels[item.id];
              const isPinnedActive = !viewerAutoHideOn && p.open && p.dock === 'right' && !p.autoHide;
              const isHighlighted =
                (viewerAutoHideOn && viewerAutoHideId === item.id) ||
                isPinnedActive ||
                (viewerAutoHideOn && !viewerAutoHideId && lastViewerRightIdRef.current === item.id);
              return (
                <React.Fragment key={item.id}>
                  {idx > 0 && (
                    <div
                      aria-hidden="true"
                      data-viewer-strip-separator={idx}
                      className="w-5 h-px bg-slate-800 shrink-0"
                    />
                  )}
                  <button
                    type="button"
                    title={`${item.title}${isPinnedActive ? ' — Expanded (click to collapse)' : viewerAutoHideOn ? ' — Collapsed (hover to peek or click to expand)' : ' — Click to expand'}`}
                    aria-label={`${item.title} panel`}
                    aria-pressed={isHighlighted}
                    onMouseEnter={() => handleViewerStripHoverEnter(item.id)}
                    onMouseLeave={() => handleViewerStripHoverLeave(item.id)}
                    onClick={() => handleViewerStripClick(item.id)}
                    className={`relative w-8 h-8 rounded-md flex items-center justify-center transition-all duration-150 ${
                      isHighlighted
                        ? 'bg-sky-500/20 text-sky-400 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.35)]'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {item.icon}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
          <div className="w-5 h-px bg-slate-800 my-0.5 shrink-0" />
          <button
            type="button"
            data-viewer-autohide-toggle="right"
            title={
              viewerAutoHideOn
                ? 'Auto-Hide: ON (click to pin panel open)'
                : 'Auto-Hide: OFF (click to enable Auto-Hide)'
            }
            aria-label={viewerAutoHideOn ? 'Turn Auto-Hide off' : 'Turn Auto-Hide on'}
            aria-pressed={viewerAutoHideOn}
            onClick={() => {
              setViewerAutoHideId(null);
              setViewerAutoHidePinnedClick(false);
              setLayout((prev) => {
                const ids: ViewerPanelId[] = ['layers', 'properties', 'measurements'];
                if (viewerAutoHideOn) {
                  const target = lastViewerRightIdRef.current ?? 'layers';
                  let next = prev;
                  for (const pid of ids) {
                    if (pid === target) {
                      next = updateViewerPanel(next, pid, { open: true, dock: 'right', autoHide: false });
                    } else if (next.panels[pid].open && next.panels[pid].dock === 'right') {
                      next = updateViewerPanel(next, pid, { autoHide: true });
                    }
                  }
                  return next;
                }
                let next = prev;
                for (const pid of ids) {
                  if (next.panels[pid].open && next.panels[pid].dock === 'right') {
                    next = updateViewerPanel(next, pid, { autoHide: true });
                  }
                }
                return next;
              });
            }}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors shrink-0 ${
              viewerAutoHideOn
                ? 'text-slate-500 hover:text-sky-300 hover:bg-slate-800'
                : 'text-sky-400 bg-sky-500/20 hover:brightness-110'
            }`}
          >
            {viewerAutoHideOn ? <ViewerPinOffIcon size={14} /> : <ViewerPinIcon size={14} />}
          </button>
        </nav>

        {/* Floating Panels */}
        {floatPanels.map((id) => renderPanel(id))}
      </div>

      {/* 6. Model / Layout Tabs */}
      <div className="h-7 px-2 flex items-center justify-between bg-[#0f1622] border-t border-slate-800 shrink-0">
        <div className="flex items-center gap-0.5" role="tablist" aria-label="Drawing spaces">
          {(
            [
              { id: 'model', label: 'Model' },
              { id: 'layout1', label: 'Layout 1 (Soon)' },
              { id: 'layout2', label: 'Layout 2 (Soon)' },
            ] as Array<{ id: ViewerSheetTab; label: string }>
          ).map((tab) => {
            const active = activeSheet === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveSheet(tab.id);
                  if (tab.id !== 'model') comingSoon(tab.id === 'layout1' ? 'Layout 1' : 'Layout 2');
                }}
                className={`h-6 px-3 text-[11px] font-medium rounded-t transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0b0f17] text-teal-300 border-x border-t border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-3 text-[10.5px] font-mono tabular-nums text-slate-500 hidden sm:flex">
          <button
            type="button"
            onClick={() => setAcksOpen(true)}
            title="View open-source DWG engine licences and acknowledgements"
            className="text-slate-400 hover:text-teal-300 underline decoration-slate-700 underline-offset-2 transition-colors whitespace-nowrap"
          >
            DWG: LibreDWG (GPL-3.0)
          </button>
          <span>
            {unitSettings.displayUnit}
            {unitSettings.calibratedScale !== null ? ' (calibrated)' : ''} · {doc.parsedVia}
          </span>
        </div>
      </div>

      {/* 7. Command Line */}
      <ViewerCommandLine lastMessage={commandLog} onExecute={handleCommandLine} />

      {/* 8. Status Bar (live X/Y coordinates + OSNAP master & per-type toggles) */}
      <footer className="h-7 px-3 flex items-center justify-between gap-3 bg-[#0a0f18] border-t border-slate-800 text-[11px] text-slate-400 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <span
            aria-label="Cursor coordinates"
            className="font-mono tabular-nums text-slate-100 whitespace-nowrap min-w-[168px]"
          >
            {cursorWorld
              ? `X ${cursorWorld.x.toFixed(unitSettings.decimals)}  Y ${cursorWorld.y.toFixed(unitSettings.decimals)}`
              : `X ${(0).toFixed(unitSettings.decimals)}  Y ${(0).toFixed(unitSettings.decimals)}`}
          </span>
          <span className="hidden md:inline font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {visibleCount}/{doc.entities.length} visible
          </span>
          <span className="hidden lg:inline font-mono tabular-nums text-slate-400 whitespace-nowrap">
            Zoom {Math.round(camera.zoom * 100)}%
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Toggle all snapping on/off"
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: !s.enabled }))}
            className={`h-5 px-2 rounded text-[10px] font-semibold transition-colors whitespace-nowrap ${
              snapConfig.enabled
                ? 'bg-teal-500/20 text-teal-200 border border-teal-500/40'
                : 'text-slate-500 hover:text-slate-300 border border-transparent'
            }`}
          >
            SNAP {snapConfig.enabled ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            title="Endpoint Snap"
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, endpoint: !s.endpoint }))}
            className={snapToggleCls(snapConfig.endpoint, 'bg-emerald-500/20 text-emerald-300')}
          >
            END
          </button>
          <button
            type="button"
            title="Midpoint Snap"
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, midpoint: !s.midpoint }))}
            className={snapToggleCls(snapConfig.midpoint, 'bg-amber-500/20 text-amber-300')}
          >
            MID
          </button>
          <button
            type="button"
            title="Center Snap"
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, center: !s.center }))}
            className={snapToggleCls(snapConfig.center, 'bg-sky-500/20 text-sky-300')}
          >
            CEN
          </button>
          <button
            type="button"
            title="Intersection Snap"
            onClick={() => setSnapConfig((s) => ({ ...s, enabled: true, intersection: !s.intersection }))}
            className={snapToggleCls(snapConfig.intersection, 'bg-pink-500/20 text-pink-300')}
          >
            INT
          </button>
          <span className="w-px h-3.5 bg-slate-800 mx-1 hidden sm:inline-block" />
          <button
            type="button"
            onClick={() => comingSoon('Ortho Mode')}
            title="Ortho Mode — Coming soon"
            className="h-5 px-2 rounded text-[10px] font-medium text-slate-600 hover:text-slate-400 whitespace-nowrap hidden sm:inline-block"
          >
            ORTHO
          </button>
          <button
            type="button"
            onClick={() => comingSoon('Grid Snap')}
            title="Grid Snap — Coming soon"
            className="h-5 px-2 rounded text-[10px] font-medium text-slate-600 hover:text-slate-400 whitespace-nowrap hidden sm:inline-block"
          >
            GRID
          </button>
        </div>
      </footer>

      <OpenSourceAcknowledgementsModal open={acksOpen} onClose={() => setAcksOpen(false)} />
    </div>
  );
};
