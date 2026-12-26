import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
import { MODEL_WORKSPACE_BG_PRESETS, isValidHexColor } from '../../engine/uiTheme';
import { ViewerBottomSheet } from './ViewerBottomSheet';
import {
  ViewerAngleIcon,
  ViewerAreaIcon,
  ViewerCalibrateIcon,
  ViewerCloseIcon,
  ViewerDistanceIcon,
  ViewerExportIcon,
  ViewerExtentsIcon,
  ViewerLayersIcon,
  ViewerOpenIcon,
  ViewerPanIcon,
  ViewerPolylineDistIcon,
  ViewerPropertiesIcon,
  ViewerRadiusIcon,
  ViewerSelectIcon,
  ViewerShieldIcon,
  ViewerStudioIcon,
  ViewerUndoIcon,
} from './ViewerIcons';
import { ViewerLayersPanel } from './ViewerLayersPanel';
import { ViewerMeasurementOverlay, type ActiveMeasureOverlayMode } from './ViewerMeasurementOverlay';
import { ViewerMeasurementsPanel } from './ViewerMeasurementsPanel';
import { ViewerPropertiesPanel } from './ViewerPropertiesPanel';
import type { ViewerRibbonMode } from './ViewerRibbon';
import { ViewerTouchMagnifier } from './ViewerTouchMagnifier';
import {
  DOUBLE_TAP_DIST_PX,
  DOUBLE_TAP_MS,
  LONG_PRESS_MOVE_TOL_PX,
  LONG_PRESS_MS,
  computePinchCamera,
} from './touchGeometry';
import { pickViewerEntity } from './viewerHitTest';
import {
  computeCalibrationScale,
  createAngleMeasurement,
  createAreaMeasurement,
  createDistanceMeasurement,
  createPolylineDistanceMeasurement,
  createRadiusMeasurement,
  findViewerSnapExtended,
  formatAngleDeg,
  formatAreaValue,
  formatLengthValue,
  type ExtendedSnapConfig,
  type ExtendedSnapResult,
  type MeasureUnitSettings,
  type ViewerMeasureItem,
  type ViewerUnit,
} from './viewerMeasurements';

type TouchSheetId = 'layers' | 'properties' | 'measure' | 'menu' | null;

interface CadMasterTouchViewerProps {
  doc: ViewerDocument;
  visibleLayerIds: Set<string>;
  camera: ViewerCamera;
  interactionMode: ViewerRibbonMode;
  selectedEntityId: string | null;
  snapConfig: ExtendedSnapConfig;
  measurements: ViewerMeasureItem[];
  unitSettings: MeasureUnitSettings;
  activePoints: ViewerPoint[];
  calibrationPoints: ViewerPoint[];
  parsing: ViewerParseProgress | null;
  errorMsg: string | null;
  toastMsg: string | null;
  onCameraChange: React.Dispatch<React.SetStateAction<ViewerCamera>>;
  onFitExtents: (w?: number, h?: number) => void;
  onOpenFileClick: () => void;
  onResetSample: () => void;
  onSetMode: (mode: ViewerRibbonMode) => void;
  onToggleLayer: (id: string) => void;
  onShowAllLayers: () => void;
  onHideAllLayers: () => void;
  onSelectEntity: (id: string | null) => void;
  onSnapConfigChange: React.Dispatch<React.SetStateAction<ExtendedSnapConfig>>;
  onUnitSettingsChange: React.Dispatch<React.SetStateAction<MeasureUnitSettings>>;
  onActivePointsChange: React.Dispatch<React.SetStateAction<ViewerPoint[]>>;
  onCalibrationPointsChange: React.Dispatch<React.SetStateAction<ViewerPoint[]>>;
  onAddMeasurement: (item: ViewerMeasureItem) => void;
  onDeleteMeasurement: (id: string) => void;
  onClearMeasurements: () => void;
  onExportCsv: () => void;
  onDismissError: () => void;
  onToast: (msg: string) => void;
  onSwitchToDesktop: () => void;
  onExitToStudio?: () => void;
  backdrop?: 'dark' | 'light';
  customBgColor?: string | null;
  onChangeCustomBgColor?: (hex: string | null) => void;
  onCancelParse?: () => void;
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

const MenuGlyph: React.FC = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
    <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />
  </svg>
);

function renderSelectionOverlay(ent: ViewerEntity, camera: ViewerCamera, w: number, h: number) {
  const s = (pt: ViewerPoint) => worldToScreen(pt, camera, w, h);
  const common = { fill: 'none', stroke: '#2dd4bf', strokeWidth: 2.5, strokeDasharray: '6 4' };
  if (ent.type === 'line') {
    const a = s(ent.p1);
    const b = s(ent.p2);
    return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...common} />;
  }
  if (ent.type === 'polyline' && ent.points.length >= 2) {
    const d = ent.points.map(s).map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    return ent.closed ? <polygon points={d} {...common} /> : <polyline points={d} {...common} />;
  }
  if (ent.type === 'circle') {
    const c = s(ent.center);
    return <circle cx={c.x} cy={c.y} r={Math.max(2, ent.radius * camera.zoom)} {...common} />;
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
    return <path d={`M ${p1.x} ${p1.y} A ${r} ${r} 0 ${span > Math.PI ? 1 : 0} ${ent.ccw ? 0 : 1} ${p2.x} ${p2.y}`} {...common} />;
  }
  if (ent.type === 'ellipse') {
    const c = s(ent.center);
    return (
      <ellipse
        cx={c.x}
        cy={c.y}
        rx={Math.max(2, ent.rx * camera.zoom)}
        ry={Math.max(2, ent.ry * camera.zoom)}
        transform={`rotate(${(-ent.rotation * 180) / Math.PI} ${c.x} ${c.y})`}
        {...common}
      />
    );
  }
  if (ent.type === 'point' || ent.type === 'text') {
    const p = s(ent.position);
    return <rect x={p.x - 10} y={p.y - 10} width={20} height={20} rx={3} fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" strokeWidth={1.8} />;
  }
  return null;
}

export const CadMasterTouchViewer: React.FC<CadMasterTouchViewerProps> = ({
  doc,
  visibleLayerIds,
  camera,
  interactionMode,
  selectedEntityId,
  snapConfig,
  measurements,
  unitSettings,
  activePoints,
  calibrationPoints,
  parsing,
  errorMsg,
  toastMsg,
  onCameraChange,
  onFitExtents,
  onOpenFileClick,
  onResetSample,
  onSetMode,
  onToggleLayer,
  onShowAllLayers,
  onHideAllLayers,
  onSelectEntity,
  onSnapConfigChange,
  onUnitSettingsChange,
  onActivePointsChange,
  onCalibrationPointsChange,
  onAddMeasurement,
  onDeleteMeasurement,
  onClearMeasurements,
  onExportCsv,
  onDismissError,
  onToast,
  onSwitchToDesktop,
  onExitToStudio,
  backdrop = 'dark',
  customBgColor = null,
  onChangeCustomBgColor,
  onCancelParse,
}) => {
  const [activeSheet, setActiveSheet] = useState<TouchSheetId>(null);
  const [quickMenu, setQuickMenu] = useState<{ x: number; y: number } | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 390, h: 720 });
  const [fingerAim, setFingerAim] = useState<{
    screen: ViewerPoint;
    world: ViewerPoint;
    snap: ExtendedSnapResult | null;
  } | null>(null);
  const [hoveredCircleOrArc, setHoveredCircleOrArc] = useState<
    Extract<ViewerEntity, { type: 'circle' | 'arc' }> | null
  >(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, ViewerPoint>>(new Map());
  const pinchRef = useRef<{
    startCamera: ViewerCamera;
    startP1: ViewerPoint;
    startP2: ViewerPoint;
  } | null>(null);
  const panRef = useRef<{
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterY: number;
    moved: boolean;
  } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const didLongPressRef = useRef(false);

  const overlayMode = toOverlayMode(interactionMode);
  const isMeasureMode = overlayMode !== null;

  // Keep viewport metrics synced across portrait/landscape rotation
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const sync = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setViewportSize({ w: r.width, h: r.height });
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    window.addEventListener('orientationchange', sync);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('orientationchange', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  // Re-render untouched Phase 1 CAD canvas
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
      customBgColor,
    });
  }, [doc, camera, visibleLayerIds, viewportSize, backdrop, customBgColor]);

  // Android back button handler (both Capacitor App plugin and browser history popstate)
  const handleBackAction = useCallback((): boolean => {
    if (quickMenu) {
      setQuickMenu(null);
      return true;
    }
    if (activeSheet) {
      setActiveSheet(null);
      return true;
    }
    if (isMeasureMode) {
      onActivePointsChange([]);
      onCalibrationPointsChange([]);
      setFingerAim(null);
      onSetMode('pan');
      onToast('Measurement cancelled');
      return true;
    }
    if (selectedEntityId) {
      onSelectEntity(null);
      return true;
    }
    return false;
  }, [
    activeSheet,
    isMeasureMode,
    onActivePointsChange,
    onCalibrationPointsChange,
    onSelectEntity,
    onSetMode,
    onToast,
    quickMenu,
    selectedEntityId,
  ]);

  useEffect(() => {
    const hasOverlay = Boolean(quickMenu || activeSheet || isMeasureMode || selectedEntityId);
    if (hasOverlay) {
      try {
        window.history.pushState({ cadMasterTouchOverlay: true }, '');
      } catch {
        // ignore history API restriction
      }
    }
  }, [activeSheet, isMeasureMode, quickMenu, selectedEntityId]);

  useEffect(() => {
    const onPopState = () => {
      handleBackAction();
    };
    window.addEventListener('popstate', onPopState);

    // Optional native Capacitor Android hardware back button
    type CapApp = {
      addListener?: (
        event: string,
        cb: (info: { canGoBack?: boolean }) => void
      ) => Promise<{ remove: () => void }> | { remove: () => void };
    };
    const capApp = (window as unknown as { Capacitor?: { Plugins?: { App?: CapApp } } })
      ?.Capacitor?.Plugins?.App;
    let removeHandle: { remove: () => void } | null = null;
    if (capApp?.addListener) {
      const res = capApp.addListener('backButton', () => {
        const consumed = handleBackAction();
        if (!consumed && window.history.length > 1) {
          window.history.back();
        }
      });
      if (res && typeof (res as Promise<{ remove: () => void }>).then === 'function') {
        void (res as Promise<{ remove: () => void }>).then((h) => {
          removeHandle = h;
        });
      } else if (res && typeof (res as { remove: () => void }).remove === 'function') {
        removeHandle = res as { remove: () => void };
      }
    }

    return () => {
      window.removeEventListener('popstate', onPopState);
      removeHandle?.remove();
    };
  }, [handleBackAction]);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const computeAim = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const worldPt = screenToWorld(sx, sy, camera, rect.width, rect.height);
      const pickTol = 26 / Math.max(1e-5, camera.zoom);
      if (interactionMode === 'measure_radius') {
        const hit = pickViewerEntity(worldPt, doc.entities, visibleLayerIds, pickTol);
        const circ = hit && (hit.type === 'circle' || hit.type === 'arc') ? hit : null;
        setHoveredCircleOrArc(circ);
        return { screen: { x: sx, y: sy }, world: worldPt, snap: null };
      }
      setHoveredCircleOrArc(null);
      const snap = findViewerSnapExtended(worldPt, doc.entities, visibleLayerIds, snapConfig, pickTol);
      return { screen: { x: sx, y: sy }, world: worldPt, snap };
    },
    [camera, doc.entities, interactionMode, snapConfig, visibleLayerIds]
  );

  const commitPoint = useCallback(
    (picked: ViewerPoint, rawWorld: ViewerPoint) => {
      if (interactionMode === 'measure_radius') {
        const pickTol = 26 / Math.max(1e-5, camera.zoom);
        const hit = pickViewerEntity(rawWorld, doc.entities, visibleLayerIds, pickTol);
        if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
          const item = createRadiusMeasurement(hit, rawWorld);
          onAddMeasurement(item);
          onToast(`R ${formatLengthValue(item.rawLength, unitSettings)} · Ø ${formatLengthValue(item.diameter || 0, unitSettings)}`);
        } else {
          onToast('Release over a circle or arc rim');
        }
        return;
      }

      if (interactionMode === 'calibrate') {
        if (calibrationPoints.length < 2) {
          const next = [...calibrationPoints, picked];
          onCalibrationPointsChange(next);
          if (next.length === 2) {
            setActiveSheet('measure');
            onToast('Enter real-world length to calibrate');
          }
        }
        return;
      }

      if (interactionMode === 'measure_distance') {
        if (activePoints.length === 1) {
          const item = createDistanceMeasurement(activePoints[0], picked);
          onAddMeasurement(item);
          onActivePointsChange([]);
          onToast(`Distance: ${formatLengthValue(item.rawLength, unitSettings)}`);
        } else {
          onActivePointsChange([picked]);
        }
      } else if (interactionMode === 'measure_polyline') {
        onActivePointsChange((prev) => [...prev, picked]);
      } else if (interactionMode === 'measure_area') {
        onActivePointsChange((prev) => [...prev, picked]);
      } else if (interactionMode === 'measure_angle') {
        if (activePoints.length === 2) {
          const item = createAngleMeasurement(activePoints[0], activePoints[1], picked);
          onAddMeasurement(item);
          onActivePointsChange([]);
          onToast(`Angle: ${formatAngleDeg(item.angleDeg, Math.min(2, unitSettings.decimals))}`);
        } else {
          onActivePointsChange((prev) => [...prev, picked]);
        }
      }
    },
    [
      activePoints,
      calibrationPoints,
      camera.zoom,
      doc.entities,
      interactionMode,
      onActivePointsChange,
      onAddMeasurement,
      onCalibrationPointsChange,
      onToast,
      unitSettings,
      visibleLayerIds,
    ]
  );

  const handleDoneMeasure = useCallback(() => {
    if (interactionMode === 'measure_polyline' && activePoints.length >= 2) {
      const item = createPolylineDistanceMeasurement(activePoints);
      onAddMeasurement(item);
      onActivePointsChange([]);
      onToast(`Polyline: ${formatLengthValue(item.rawLength, unitSettings)}`);
    } else if (interactionMode === 'measure_area' && activePoints.length >= 3) {
      const item = createAreaMeasurement(activePoints);
      onAddMeasurement(item);
      onActivePointsChange([]);
      onToast(`Area: ${formatAreaValue(item.rawArea, unitSettings)}`);
    } else {
      setActiveSheet('measure');
    }
  }, [activePoints, interactionMode, onActivePointsChange, onAddMeasurement, onToast, unitSettings]);

  const handleUndoPoint = useCallback(() => {
    if (interactionMode === 'calibrate') {
      onCalibrationPointsChange((prev) => prev.slice(0, -1));
      return;
    }
    onActivePointsChange((prev) => prev.slice(0, -1));
  }, [interactionMode, onActivePointsChange, onCalibrationPointsChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setQuickMenu(null);
    didLongPressRef.current = false;

    // Two fingers -> Pinch zoom + pan simultaneously
    if (pointersRef.current.size === 2) {
      clearLongPress();
      setFingerAim(null);
      panRef.current = null;
      const pts = Array.from(pointersRef.current.values());
      pinchRef.current = { startCamera: camera, startP1: pts[0], startP2: pts[1] };
      return;
    }

    if (pointersRef.current.size === 1) {
      // Measure / Calibrate mode: finger down shows magnifier loupe; release places point!
      if (isMeasureMode) {
        const aim = computeAim(e.clientX, e.clientY);
        if (aim) setFingerAim(aim);
        return;
      }

      // Pan / Select mode: track drag + schedule long-press quick menu
      panRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startCenterX: camera.centerX,
        startCenterY: camera.centerY,
        moved: false,
      };
      const lx = e.clientX;
      const ly = e.clientY;
      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        if (panRef.current && !panRef.current.moved && pointersRef.current.size === 1) {
          didLongPressRef.current = true;
          const clampedX = Math.max(12, Math.min(window.innerWidth - 224, lx - 106));
          const clampedY = Math.max(64, Math.min(window.innerHeight - 280, ly - 16));
          setQuickMenu({ x: clampedX, y: clampedY });
        }
      }, LONG_PRESS_MS);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Pinch gesture
    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      onCameraChange(
        computePinchCamera({
          startCamera: pinchRef.current.startCamera,
          startP1: pinchRef.current.startP1,
          startP2: pinchRef.current.startP2,
          currP1: pts[0],
          currP2: pts[1],
          viewportW: rect.width,
          viewportH: rect.height,
        })
      );
      return;
    }

    // Measure magnifier aiming
    if (isMeasureMode && pointersRef.current.size === 1) {
      const aim = computeAim(e.clientX, e.clientY);
      if (aim) setFingerAim(aim);
      return;
    }

    // Single-finger drag to pan
    if (panRef.current && pointersRef.current.size === 1) {
      const dx = e.clientX - panRef.current.startX;
      const dy = e.clientY - panRef.current.startY;
      if (Math.hypot(dx, dy) > LONG_PRESS_MOVE_TOL_PX) {
        panRef.current.moved = true;
        clearLongPress();
      }
      if (panRef.current.moved) {
        onCameraChange((prev) => ({
          ...prev,
          centerX: panRef.current!.startCenterX - dx / prev.zoom,
          centerY: panRef.current!.startCenterY + dy / prev.zoom,
        }));
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasPinch = pinchRef.current !== null;
    pointersRef.current.delete(e.pointerId);
    clearLongPress();

    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }

    // Precise pick on finger release in measure mode
    if (isMeasureMode && !wasPinch && pointersRef.current.size === 0 && fingerAim) {
      const targetPt = fingerAim.snap?.point || fingerAim.world;
      commitPoint(targetPt, fingerAim.world);
      setFingerAim(null);
      return;
    }

    // Handle tap (Select) & double-tap (Zoom Extents) when not panning/pinching
    if (!isMeasureMode && !wasPinch && !didLongPressRef.current && panRef.current && !panRef.current.moved) {
      const now = Date.now();
      const prevTap = lastTapRef.current;
      if (
        prevTap &&
        now - prevTap.time <= DOUBLE_TAP_MS &&
        Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <= DOUBLE_TAP_DIST_PX
      ) {
        lastTapRef.current = null;
        onFitExtents(viewportSize.w, viewportSize.h);
        onToast('Zoom Extents');
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const wpt = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, camera, rect.width, rect.height);
          const pickTol = 18 / Math.max(1e-5, camera.zoom);
          const hit = pickViewerEntity(wpt, doc.entities, visibleLayerIds, pickTol);
          onSelectEntity(hit ? hit.id : null);
          if (hit) {
            onToast(`Selected ${hit.type} — tap Properties`);
          }
        }
      }
    }

    if (pointersRef.current.size === 0) {
      panRef.current = null;
      setFingerAim(null);
    }
  };

  const selectedEntity = useMemo(() => {
    if (!selectedEntityId) return null;
    const ent = doc.entities.find((e) => e.id === selectedEntityId) || null;
    return ent && visibleLayerIds.has(ent.layerId) ? ent : null;
  }, [doc.entities, selectedEntityId, visibleLayerIds]);

  const calibrationRawDistance =
    calibrationPoints.length === 2
      ? Math.hypot(
          calibrationPoints[1].x - calibrationPoints[0].x,
          calibrationPoints[1].y - calibrationPoints[0].y
        )
      : null;

  const canUndoPoint =
    interactionMode === 'calibrate' ? calibrationPoints.length > 0 : activePoints.length > 0;
  const canDoneMeasure =
    (interactionMode === 'measure_polyline' && activePoints.length >= 2) ||
    (interactionMode === 'measure_area' && activePoints.length >= 3);

  const measurePromptLabel =
    interactionMode === 'measure_distance'
      ? activePoints.length === 0 ? 'Hold & release start point' : 'Hold & release end point'
      : interactionMode === 'measure_polyline'
        ? `Polyline · ${activePoints.length} pts`
        : interactionMode === 'measure_area'
          ? `Area · ${activePoints.length} pts`
          : interactionMode === 'measure_angle'
            ? activePoints.length === 0 ? 'Pick 1st ray' : activePoints.length === 1 ? 'Pick vertex' : 'Pick 2nd ray'
            : interactionMode === 'measure_radius'
              ? 'Hold & release circle/arc'
              : `Calibrate · ${calibrationPoints.length}/2 pts`;

  const dockBtnCls = (active: boolean) =>
    `min-h-[54px] min-w-[48px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
      active
        ? 'text-teal-300 bg-teal-500/15'
        : 'text-slate-300 active:bg-slate-800/80'
    }`;

  return (
    <div
      ref={containerRef}
      style={{
        backgroundColor: isValidHexColor(customBgColor)
          ? customBgColor
          : backdrop === 'light'
            ? '#f8fafc'
            : '#0b0f17',
      }}
      className="relative w-full h-[100dvh] text-slate-100 select-none overflow-hidden touch-none"
    >
      {/* Full-screen CAD Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="w-full h-full block touch-none"
      />

      {/* Selection Highlight Overlay */}
      {selectedEntity && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
          viewBox={`0 0 ${Math.max(1, viewportSize.w)} ${Math.max(1, viewportSize.h)}`}
        >
          {renderSelectionOverlay(selectedEntity, camera, viewportSize.w, viewportSize.h)}
        </svg>
      )}

      {/* Shared Measurement & 4-OSNAP Vector Overlay */}
      <ViewerMeasurementOverlay
        camera={camera}
        width={viewportSize.w}
        height={viewportSize.h}
        unitSettings={unitSettings}
        measurements={measurements}
        activeMode={overlayMode}
        activePoints={activePoints}
        calibrationPoints={calibrationPoints}
        cursorWorld={fingerAim?.world || null}
        snapResult={fingerAim?.snap || null}
        hoveredCircleOrArc={hoveredCircleOrArc}
      />

      {/* Circular Magnifier Loupe above finger during Measure Mode */}
      {isMeasureMode && fingerAim && (
        <ViewerTouchMagnifier
          sourceCanvas={canvasRef.current}
          fingerScreen={fingerAim.screen}
          worldPoint={fingerAim.world}
          snapResult={fingerAim.snap}
          viewportW={viewportSize.w}
          viewportH={viewportSize.h}
          decimals={unitSettings.decimals}
        />
      )}

      {/* Small Translucent Top Bar (Open, file name, menu) */}
      <header className="fixed top-0 left-0 right-0 z-30 pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] bg-[#0f1622]/90 backdrop-blur-md border-b border-slate-800/90">
        <div className="h-[52px] px-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenFileClick}
            aria-label="Open DWG or DXF file"
            className="min-w-[48px] min-h-[48px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-teal-300 active:bg-slate-800 transition-colors shrink-0"
          >
            <ViewerOpenIcon size={20} />
            <span className="text-[12.5px] font-semibold hidden sm:inline">Open</span>
          </button>

          <div className="min-w-0 flex-1 text-center">
            <div className="text-[13.5px] font-semibold text-white truncate">
              {doc.filename}
            </div>
            <div className="flex items-center justify-center gap-1 text-[10.5px] text-slate-400 leading-none mt-0.5">
              <ViewerShieldIcon size={10} className="text-emerald-300" />
              <span>Read-Only · {unitSettings.displayUnit}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSheet('menu')}
            aria-label="Open menu"
            className="min-w-[48px] min-h-[48px] rounded-xl flex items-center justify-center text-slate-200 active:bg-slate-800 transition-colors shrink-0"
          >
            <MenuGlyph />
          </button>
        </div>
      </header>

      {/* Floating Measure Action Bar (Undo point / Done / Cancel) */}
      {isMeasureMode && (
        <div
          style={{ bottom: 'calc(68px + env(safe-area-inset-bottom))' }}
          className="fixed left-3 right-3 z-30 flex justify-center pointer-events-none"
        >
          <div className="pointer-events-auto flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0f1622]/95 border border-slate-700 shadow-2xl max-w-full">
            <span className="text-[11px] font-medium text-teal-200 px-2 truncate max-w-[140px] hidden sm:inline">
              {measurePromptLabel}
            </span>
            <button
              type="button"
              disabled={!canUndoPoint}
              onClick={handleUndoPoint}
              className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-slate-800 active:bg-slate-700 disabled:opacity-40 text-slate-100 text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <ViewerUndoIcon size={16} />
              <span>Undo</span>
            </button>
            <button
              type="button"
              disabled={!canDoneMeasure}
              onClick={handleDoneMeasure}
              className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-teal-500 active:bg-teal-400 disabled:opacity-40 text-[#041016] text-[12.5px] font-semibold whitespace-nowrap"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => {
                onActivePointsChange([]);
                onCalibrationPointsChange([]);
                setFingerAim(null);
                onSetMode('pan');
              }}
              className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-rose-500/20 active:bg-rose-500/35 text-rose-200 text-[12px] font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <ViewerCloseIcon size={15} />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}

      {/* Toast / Error Banners */}
      {toastMsg && (
        <div
          style={{ top: 'calc(60px + env(safe-area-inset-top))' }}
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl bg-[#131c2b]/95 border border-slate-700 text-[12px] text-slate-100 shadow-xl max-w-[90vw] truncate"
        >
          {toastMsg}
        </div>
      )}
      {errorMsg && (
        <div
          style={{ top: 'calc(60px + env(safe-area-inset-top))' }}
          className="fixed left-3 right-3 max-w-md mx-auto z-40 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-950/95 border border-rose-500/50 text-[12px] text-rose-100 shadow-xl"
        >
          <span className="truncate">{errorMsg}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center"
          >
            <ViewerCloseIcon size={16} />
          </button>
        </div>
      )}

      {/* Worker Parsing Overlay */}
      {parsing && (
        <div className="fixed inset-0 bg-[#0b0f17]/82 backdrop-blur-xs flex items-center justify-center p-6 z-50">
          <div className="w-full max-w-xs rounded-2xl bg-[#111927] border border-slate-700 p-5 space-y-3 shadow-2xl">
            <div className="text-[14px] font-semibold text-white">Opening drawing...</div>
            <div className="text-[12px] text-slate-400 truncate">{parsing.label}</div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-sky-400 transition-all"
                style={{ width: `${parsing.percent}%` }}
              />
            </div>
            {onCancelParse && (
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[11px] text-slate-400">
                  {Math.round(parsing.percent)}%
                </span>
                <button
                  type="button"
                  onClick={onCancelParse}
                  className="h-8 px-3 rounded-lg border border-slate-600 bg-slate-800 active:bg-slate-700 text-[12px] font-medium text-slate-200"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Long-Press Quick Tool Menu */}
      {quickMenu && (
        <div className="fixed inset-0 z-40" onPointerDown={() => setQuickMenu(null)}>
          <div
            style={{ left: `${quickMenu.x}px`, top: `${quickMenu.y}px` }}
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed w-[212px] rounded-2xl bg-[#131c2b]/95 backdrop-blur-md border border-slate-700 shadow-2xl p-2 grid grid-cols-2 gap-1.5"
          >
            {[
              { label: 'Select', icon: <ViewerSelectIcon size={18} />, run: () => onSetMode('select') },
              { label: 'Pan', icon: <ViewerPanIcon size={18} />, run: () => onSetMode('pan') },
              { label: 'Distance', icon: <ViewerDistanceIcon size={18} />, run: () => onSetMode('measure_distance') },
              { label: 'Area', icon: <ViewerAreaIcon size={18} />, run: () => onSetMode('measure_area') },
              { label: 'Angle', icon: <ViewerAngleIcon size={18} />, run: () => onSetMode('measure_angle') },
              { label: 'Fit View', icon: <ViewerExtentsIcon size={18} />, run: onFitExtents },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setQuickMenu(null);
                  item.run();
                }}
                className="min-h-[48px] px-2 rounded-xl bg-slate-800/80 active:bg-teal-500/25 text-slate-100 text-[12px] font-medium flex flex-col items-center justify-center gap-1"
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Tool Dock (Pan, Measure, Layers, Properties, Fit — all >= 48dp) */}
      <nav
        aria-label="Mobile tool dock"
        className="fixed bottom-0 left-0 right-0 z-30 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] bg-[#0f1622]/92 backdrop-blur-md border-t border-slate-800/90"
      >
        <div className="h-[60px] px-1.5 max-w-2xl mx-auto flex items-center justify-around gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onSetMode('pan');
            }}
            className={dockBtnCls(!isMeasureMode && activeSheet === null)}
          >
            <ViewerPanIcon size={21} />
            <span className="text-[10.5px] font-medium">Pan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('measure')}
            className={dockBtnCls(isMeasureMode || activeSheet === 'measure')}
          >
            <ViewerDistanceIcon size={21} />
            <span className="text-[10.5px] font-medium">Measure</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('layers')}
            className={dockBtnCls(activeSheet === 'layers')}
          >
            <ViewerLayersIcon size={21} />
            <span className="text-[10.5px] font-medium">Layers</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSheet('properties')}
            className={dockBtnCls(activeSheet === 'properties')}
          >
            <ViewerPropertiesIcon size={21} />
            <span className="text-[10.5px] font-medium">Properties</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onFitExtents();
              onToast('Zoom Extents');
            }}
            className={dockBtnCls(false)}
          >
            <ViewerExtentsIcon size={21} />
            <span className="text-[10.5px] font-medium">Fit</span>
          </button>
        </div>
      </nav>

      {/* Swipe-up Bottom Sheet: Layers */}
      <ViewerBottomSheet
        open={activeSheet === 'layers'}
        title="Layers"
        subtitle={`${visibleLayerIds.size} of ${doc.layers.length} visible`}
        onClose={() => setActiveSheet(null)}
      >
        <ViewerLayersPanel
          layers={doc.layers}
          visibleLayerIds={visibleLayerIds}
          onToggleLayer={onToggleLayer}
          onShowAll={onShowAllLayers}
          onHideAll={onHideAllLayers}
        />
      </ViewerBottomSheet>

      {/* Swipe-up Bottom Sheet: Properties */}
      <ViewerBottomSheet
        open={activeSheet === 'properties'}
        title="Properties"
        subtitle={selectedEntity ? `Selected ${selectedEntity.type}` : 'Drawing summary'}
        onClose={() => setActiveSheet(null)}
      >
        <ViewerPropertiesPanel
          doc={doc}
          selectedEntity={selectedEntity}
          onClearSelection={() => onSelectEntity(null)}
          onSelectMode={() => {
            onSetMode('select');
            setActiveSheet(null);
            onToast('Tap any object to inspect');
          }}
        />
      </ViewerBottomSheet>

      {/* Swipe-up Bottom Sheet: Measure Tools, Snap & Results */}
      <ViewerBottomSheet
        open={activeSheet === 'measure'}
        title="Measure & Snap"
        subtitle="Hold finger on canvas to aim with magnifier, release to place"
        onClose={() => setActiveSheet(null)}
      >
        <div className="p-3 border-b border-slate-800 space-y-3 shrink-0">
          {/* 5 Measurement Tools + Calibrate */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { mode: 'measure_distance' as const, label: 'Distance', icon: <ViewerDistanceIcon size={18} /> },
              { mode: 'measure_polyline' as const, label: 'Polyline', icon: <ViewerPolylineDistIcon size={18} /> },
              { mode: 'measure_area' as const, label: 'Area', icon: <ViewerAreaIcon size={18} /> },
              { mode: 'measure_angle' as const, label: 'Angle', icon: <ViewerAngleIcon size={18} /> },
              { mode: 'measure_radius' as const, label: 'Rad / Dia', icon: <ViewerRadiusIcon size={18} /> },
              { mode: 'calibrate' as const, label: 'Calibrate', icon: <ViewerCalibrateIcon size={18} /> },
            ].map((t) => (
              <button
                key={t.mode}
                type="button"
                onClick={() => {
                  onSetMode(t.mode);
                  setActiveSheet(null);
                }}
                className={`min-h-[54px] px-2 rounded-xl flex flex-col items-center justify-center gap-1 text-[11.5px] font-medium border transition-colors ${
                  interactionMode === t.mode
                    ? 'bg-teal-500/20 text-teal-200 border-teal-400/60'
                    : 'bg-[#131c2b] text-slate-200 border-slate-800 active:bg-slate-800'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Touch-sized Snap Toggles */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => onSnapConfigChange((s) => ({ ...s, enabled: !s.enabled }))}
              className={`min-h-[48px] px-3 rounded-xl text-[11.5px] font-semibold border whitespace-nowrap shrink-0 ${
                snapConfig.enabled
                  ? 'bg-teal-500/20 text-teal-200 border-teal-400/50'
                  : 'bg-[#131c2b] text-slate-400 border-slate-800'
              }`}
            >
              Snap {snapConfig.enabled ? 'On' : 'Off'}
            </button>
            {(
              [
                { key: 'endpoint', label: 'End' },
                { key: 'midpoint', label: 'Mid' },
                { key: 'center', label: 'Center' },
                { key: 'intersection', label: 'Int' },
              ] as const
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() =>
                  onSnapConfigChange((prev) => ({
                    ...prev,
                    enabled: true,
                    [s.key]: !prev[s.key],
                  }))
                }
                className={`min-h-[48px] flex-1 min-w-[54px] px-2 rounded-xl text-[11.5px] font-medium border whitespace-nowrap ${
                  snapConfig.enabled && snapConfig[s.key]
                    ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                    : 'bg-[#131c2b] text-slate-500 border-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Shared Measurements Panel (Units, Decimals, Calibrate input, Delete, Clear All, CSV) */}
        <ViewerMeasurementsPanel
          measurements={measurements}
          unitSettings={unitSettings}
          isCalibrating={interactionMode === 'calibrate'}
          calibrationPointCount={calibrationPoints.length}
          calibrationRawDistance={calibrationRawDistance}
          onChangeUnit={(u: ViewerUnit) => onUnitSettingsChange((p) => ({ ...p, displayUnit: u }))}
          onChangeDecimals={(d) => onUnitSettingsChange((p) => ({ ...p, decimals: d }))}
          onStartCalibrate={() => {
            onSetMode('calibrate');
            setActiveSheet(null);
          }}
          onCancelCalibrate={() => onSetMode('pan')}
          onApplyCalibration={(realLen) => {
            if (calibrationPoints.length < 2) return;
            const scale = computeCalibrationScale(calibrationPoints[0], calibrationPoints[1], realLen);
            if (!scale) {
              onToast('Pick two distinct points');
              return;
            }
            onUnitSettingsChange((p) => ({ ...p, calibratedScale: scale }));
            onCalibrationPointsChange([]);
            onSetMode('measure_distance');
            onToast(`Calibrated (${realLen} ${unitSettings.displayUnit})`);
          }}
          onResetCalibration={() => {
            onUnitSettingsChange((p) => ({ ...p, calibratedScale: null }));
            onToast('Calibration reset');
          }}
          onDelete={onDeleteMeasurement}
          onClearAll={onClearMeasurements}
          onExportCsv={onExportCsv}
        />
      </ViewerBottomSheet>

      {/* Swipe-up Bottom Sheet: Menu */}
      <ViewerBottomSheet
        open={activeSheet === 'menu'}
        title="CAD Master"
        subtitle={doc.filename}
        onClose={() => setActiveSheet(null)}
      >
        <div className="p-3 space-y-2">
          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onOpenFileClick();
            }}
            className="w-full min-h-[52px] px-4 rounded-xl bg-teal-500 active:bg-teal-400 text-[#041016] text-[14px] font-semibold flex items-center gap-3"
          >
            <ViewerOpenIcon size={20} />
            <span>Open DWG / DXF File</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onExportCsv();
            }}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#131c2b] active:bg-slate-800 border border-slate-800 text-slate-100 text-[13.5px] font-medium flex items-center gap-3"
          >
            <ViewerExportIcon size={18} />
            <span>Export Measurements CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onResetSample();
            }}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#131c2b] active:bg-slate-800 border border-slate-800 text-slate-100 text-[13.5px] font-medium flex items-center gap-3"
          >
            <ViewerExtentsIcon size={18} />
            <span>Load Demo Blueprint</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              onSwitchToDesktop();
            }}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#131c2b] active:bg-slate-800 border border-slate-800 text-slate-100 text-[13.5px] font-medium flex items-center gap-3"
          >
            <ViewerPropertiesIcon size={18} />
            <span>Switch to Desktop UI</span>
          </button>

          {onChangeCustomBgColor && (
            <div className="rounded-xl bg-[#131c2b] border border-slate-800 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Model Workspace Color
                </span>
                {customBgColor && (
                  <button
                    type="button"
                    onClick={() => onChangeCustomBgColor(null)}
                    className="text-[11px] text-sky-400 font-medium"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {MODEL_WORKSPACE_BG_PRESETS.map((preset) => {
                  const activeHex = isValidHexColor(customBgColor)
                    ? customBgColor.toLowerCase()
                    : backdrop === 'light'
                      ? '#f8fafc'
                      : '#0b0f17';
                  const active = activeHex === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      aria-label={`Workspace color ${preset.label}`}
                      onClick={() => onChangeCustomBgColor(preset.color)}
                      style={{ backgroundColor: preset.color }}
                      className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                        active ? 'border-sky-400 scale-105' : 'border-slate-600'
                      }`}
                    />
                  );
                })}
                <label className="ml-auto flex items-center gap-2 px-2.5 h-8 rounded-lg bg-[#0b1220] border border-slate-700 text-[11px] text-slate-300">
                  <span>Custom</span>
                  <input
                    type="color"
                    data-model-bg-picker="touch-viewer"
                    aria-label="Custom Model Workspace Color"
                    value={
                      isValidHexColor(customBgColor)
                        ? customBgColor
                        : backdrop === 'light'
                          ? '#f8fafc'
                          : '#0b0f17'
                    }
                    onChange={(e) => onChangeCustomBgColor(e.target.value)}
                    className="w-6 h-6 p-0 border-0 bg-transparent rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}

          {onExitToStudio && (
            <button
              type="button"
              onClick={() => {
                setActiveSheet(null);
                onExitToStudio();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#131c2b] active:bg-slate-800 border border-slate-800 text-slate-100 text-[13.5px] font-medium flex items-center gap-3"
            >
              <ViewerStudioIcon size={18} />
              <span>Open Full Studio</span>
            </button>
          )}
        </div>
      </ViewerBottomSheet>
    </div>
  );
};
