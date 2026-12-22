import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StudioBrandLogo } from '../../components/studio/StudioBrandLogo';
import { createSampleViewerDocument } from '../parser/viewerMapper';
import { parseDrawingFile } from '../parser/viewerParserClient';
import {
  computeZoomExtentsCamera,
  renderViewerScene,
  screenToWorld,
} from '../renderer/viewerRenderer';
import {
  DEFAULT_VIEWER_SNAP,
  computeAreaMeasurement,
  computeDistanceMeasurement,
  findViewerSnap,
  formatArea,
  formatLength,
} from '../renderer/viewerSnapAndMeasure';
import type {
  ViewerCamera,
  ViewerDocument,
  ViewerMeasurement,
  ViewerParseProgress,
  ViewerPoint,
  ViewerSnapConfig,
  ViewerSnapResult,
  ViewerToolMode,
} from '../types';
import {
  ViewerAreaIcon,
  ViewerCloseIcon,
  ViewerDistanceIcon,
  ViewerExtentsIcon,
  ViewerEyeIcon,
  ViewerEyeOffIcon,
  ViewerLayersIcon,
  ViewerOpenIcon,
  ViewerPanIcon,
  ViewerShieldIcon,
  ViewerSnapCenterIcon,
  ViewerSnapEndIcon,
  ViewerSnapMidIcon,
  ViewerStudioIcon,
  ViewerTrashIcon,
  ViewerZoomInIcon,
  ViewerZoomOutIcon,
} from './ViewerIcons';

interface CadMasterViewerProps {
  onExitToStudio?: () => void;
}

export const CadMasterViewer: React.FC<CadMasterViewerProps> = ({ onExitToStudio }) => {
  const [doc, setDoc] = useState<ViewerDocument>(() => createSampleViewerDocument());
  const [visibleLayerIds, setVisibleLayerIds] = useState<Set<string>>(
    () => new Set(doc.layers.map((l) => l.id))
  );
  const [camera, setCamera] = useState<ViewerCamera>({ centerX: 80, centerY: 40, zoom: 5 });
  const [tool, setTool] = useState<ViewerToolMode>('pan');
  const [snapConfig, setSnapConfig] = useState<ViewerSnapConfig>(DEFAULT_VIEWER_SNAP);
  const [snapResult, setSnapResult] = useState<ViewerSnapResult | null>(null);
  const [cursorWorld, setCursorWorld] = useState<ViewerPoint | null>(null);
  const [activePoints, setActivePoints] = useState<ViewerPoint[]>([]);
  const [measurements, setMeasurements] = useState<ViewerMeasurement[]>([]);
  const [layersOpen, setLayersOpen] = useState(true);
  const [parsing, setParsing] = useState<ViewerParseProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startCenterX: number;
    startCenterY: number;
  } | null>(null);
  const spaceHeldRef = useRef(false);

  const fitExtents = useCallback((targetDoc: ViewerDocument) => {
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const w = rect?.width || 1000;
    const h = rect?.height || 640;
    setCamera(computeZoomExtentsCamera(targetDoc.bbox, w, h, 0.84));
  }, []);

  // Auto-fit on first mount and whenever document changes
  useEffect(() => {
    const raf = requestAnimationFrame(() => fitExtents(doc));
    return () => cancelAnimationFrame(raf);
  }, [doc, fitExtents]);

  // Render scene on state updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderViewerScene(canvas, {
      doc,
      camera,
      visibleLayerIds,
      snapResult: tool === 'pan' ? null : snapResult,
      activeMeasureKind:
        tool === 'measure_distance' ? 'distance' : tool === 'measure_area' ? 'area' : null,
      activeMeasurePoints: activePoints,
      cursorWorld,
      measurements,
    });
  }, [doc, camera, visibleLayerIds, snapResult, tool, activePoints, cursorWorld, measurements]);

  // Re-render on window resize
  useEffect(() => {
    const onResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      renderViewerScene(canvas, {
        doc,
        camera,
        visibleLayerIds,
        snapResult: tool === 'pan' ? null : snapResult,
        activeMeasureKind:
          tool === 'measure_distance' ? 'distance' : tool === 'measure_area' ? 'area' : null,
        activeMeasurePoints: activePoints,
        cursorWorld,
        measurements,
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [doc, camera, visibleLayerIds, snapResult, tool, activePoints, cursorWorld, measurements]);

  const finishMeasurement = useCallback(() => {
    if (tool === 'measure_distance' && activePoints.length >= 2) {
      setMeasurements((prev) => [computeDistanceMeasurement(activePoints), ...prev]);
    } else if (tool === 'measure_area' && activePoints.length >= 3) {
      setMeasurements((prev) => [computeAreaMeasurement(activePoints), ...prev]);
    }
    setActivePoints([]);
  }, [tool, activePoints]);

  // Keyboard shortcuts: Escape cancels active measurement, Enter finishes, Space pans
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeldRef.current = true;
      if (e.key === 'Escape') {
        setActivePoints([]);
        setTool('pan');
        setSnapResult(null);
      } else if (e.key === 'Enter' && activePoints.length >= 2) {
        finishMeasurement();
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
  }, [activePoints.length, finishMeasurement]);

  const handleOpenFile = useCallback(async (file: File) => {
    setErrorMsg(null);
    setParsing({ stage: 'reading', label: `Opening "${file.name}"...`, percent: 5 });
    try {
      const parsed = await parseDrawingFile(file, (p) => setParsing(p));
      setDoc(parsed);
      setVisibleLayerIds(new Set(parsed.layers.filter((l) => l.visible).map((l) => l.id)));
      setMeasurements([]);
      setActivePoints([]);
      setTool('pan');
      setParsing(null);
    } catch (err) {
      setParsing(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse drawing file.');
    }
  }, []);

  const handleZoomBy = useCallback((factor: number) => {
    setCamera((prev) => ({
      ...prev,
      zoom: Math.max(1e-5, Math.min(1e5, prev.zoom * factor)),
    }));
  }, []);

  const updatePointerWorld = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const worldPt = screenToWorld(sx, sy, camera, rect.width, rect.height);
      setCursorWorld(worldPt);

      if (tool !== 'pan') {
        const pickTolWorld = 16 / Math.max(1e-5, camera.zoom);
        const snap = findViewerSnap(
          worldPt,
          doc.entities,
          visibleLayerIds,
          snapConfig,
          pickTolWorld
        );
        setSnapResult(snap);
        return snap?.point || worldPt;
      }
      setSnapResult(null);
      return worldPt;
    },
    [camera, doc.entities, snapConfig, tool, visibleLayerIds]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const isPanGesture = e.button === 1 || spaceHeldRef.current || tool === 'pan';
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

    if (e.button === 0 && (tool === 'measure_distance' || tool === 'measure_area')) {
      const picked = updatePointerWorld(e.clientX, e.clientY);
      if (!picked) return;
      if (tool === 'measure_distance') {
        if (activePoints.length === 1) {
          const done = computeDistanceMeasurement([activePoints[0], picked]);
          setMeasurements((prev) => [done, ...prev]);
          setActivePoints([]);
        } else {
          setActivePoints([picked]);
        }
      } else {
        setActivePoints((prev) => [...prev, picked]);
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
    if (tool === 'measure_area' && activePoints.length >= 3) {
      finishMeasurement();
    }
  };

  const toggleLayer = (id: string) => {
    setVisibleLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleCount = useMemo(() => {
    let n = 0;
    for (const ent of doc.entities) if (visibleLayerIds.has(ent.layerId)) n++;
    return n;
  }, [doc.entities, visibleLayerIds]);

  const statusPrompt =
    tool === 'measure_distance'
      ? activePoints.length === 0
        ? 'Distance: Click first point (Endpoint / Midpoint / Center snap active)'
        : 'Distance: Click second point to measure'
      : tool === 'measure_area'
        ? activePoints.length < 3
          ? `Area: Click vertex ${activePoints.length + 1} (min 3 points)`
          : 'Area: Click more vertices, or double-click / press Enter to close'
        : 'Pan & Zoom: Drag to pan, scroll wheel to zoom, drop a .dwg or .dxf file to open';

  const ToolBtn: React.FC<{
    active?: boolean;
    title: string;
    label?: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = ({ active, title, label, icon, onClick }) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] font-medium transition-colors whitespace-nowrap ${
        active
          ? 'bg-teal-500/20 text-teal-300 border border-teal-400/50'
          : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
      }`}
    >
      {icon}
      {label && <span className="hidden md:inline">{label}</span>}
    </button>
  );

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

      {/* Top Header Bar */}
      <header className="h-12 px-3 flex items-center justify-between gap-2 bg-[#0f1622] border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <StudioBrandLogo size={24} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold tracking-tight text-white whitespace-nowrap">
                CAD Master
              </span>
              <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-teal-300 font-medium whitespace-nowrap">
                Step 1 · 2D Viewer
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate max-w-[260px]">
              {doc.filename}
              {doc.dwgVersion ? ` · ${doc.dwgVersion}` : ''}
            </div>
          </div>
        </div>

        {/* Center Phase 1 Tool Strip */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-8 px-3 rounded-lg bg-teal-500 hover:bg-teal-400 text-[#041016] text-[12px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ViewerOpenIcon size={15} />
            <span>Open DWG / DXF</span>
          </button>

          <span className="h-5 w-px bg-slate-800 mx-1 shrink-0" />

          <ToolBtn
            active={tool === 'pan'}
            title="Pan (Drag)"
            label="Pan"
            icon={<ViewerPanIcon size={15} />}
            onClick={() => {
              setTool('pan');
              setActivePoints([]);
            }}
          />
          <ToolBtn
            title="Zoom In"
            icon={<ViewerZoomInIcon size={15} />}
            onClick={() => handleZoomBy(1.3)}
          />
          <ToolBtn
            title="Zoom Out"
            icon={<ViewerZoomOutIcon size={15} />}
            onClick={() => handleZoomBy(1 / 1.3)}
          />
          <ToolBtn
            title="Zoom Extents"
            label="Extents"
            icon={<ViewerExtentsIcon size={15} />}
            onClick={() => fitExtents(doc)}
          />

          <span className="h-5 w-px bg-slate-800 mx-1 shrink-0" />

          <ToolBtn
            active={tool === 'measure_distance'}
            title="Measure Distance"
            label="Distance"
            icon={<ViewerDistanceIcon size={15} />}
            onClick={() => {
              setTool('measure_distance');
              setActivePoints([]);
            }}
          />
          <ToolBtn
            active={tool === 'measure_area'}
            title="Measure Area"
            label="Area"
            icon={<ViewerAreaIcon size={15} />}
            onClick={() => {
              setTool('measure_area');
              setActivePoints([]);
            }}
          />

          <span className="h-5 w-px bg-slate-800 mx-1 shrink-0" />

          <ToolBtn
            active={layersOpen}
            title="Toggle Layers & Measurements Panel"
            label="Layers"
            icon={<ViewerLayersIcon size={15} />}
            onClick={() => setLayersOpen((v) => !v)}
          />
        </div>

        {/* Right: Read-Only Badge & Return to Studio */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            title={`Original file never modified · SHA-256: ${doc.sha256}`}
            className="hidden xl:flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2 py-1"
          >
            <ViewerShieldIcon size={13} />
            <span>Read-Only</span>
          </div>
          {onExitToStudio && (
            <button
              type="button"
              onClick={onExitToStudio}
              className="h-8 px-2.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-[11.5px] font-medium text-slate-200 flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ViewerStudioIcon size={14} />
              <span className="hidden sm:inline">Full Studio</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Viewport + Right Layers/Measurements Panel */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <div className="flex-1 relative min-w-0">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            onDoubleClick={handleDoubleClick}
            className={`w-full h-full block touch-none ${
              tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
            }`}
          />

          {/* Worker Progress Overlay */}
          {parsing && (
            <div className="absolute inset-0 bg-[#0b0f17]/80 backdrop-blur-xs flex items-center justify-center z-40">
              <div className="w-80 rounded-xl bg-[#111927] border border-slate-700 p-4 space-y-2.5 shadow-2xl">
                <div className="text-[12.5px] font-semibold text-white">
                  Parsing with LibreDWG Worker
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

          {/* Error Toast */}
          {errorMsg && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-rose-950/95 border border-rose-500/50 text-[12px] text-rose-100 shadow-xl">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-300 hover:text-white"
              >
                <ViewerCloseIcon size={13} />
              </button>
            </div>
          )}

          {/* Drag-and-Drop Overlay */}
          {isDraggingFile && (
            <div className="pointer-events-none absolute inset-3 rounded-xl border-2 border-dashed border-teal-400 bg-teal-500/10 flex items-center justify-center z-50">
              <div className="px-5 py-3 rounded-xl bg-[#0f1622] border border-teal-400/60 text-[13px] font-semibold text-teal-200 shadow-xl">
                Drop .DWG or .DXF file to open (Read-Only)
              </div>
            </div>
          )}

          {/* Sample Demo Action Chip when viewing built-in blueprint */}
          {doc.format === 'sample' && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0f1622]/90 border border-slate-700/80 text-[11.5px] text-slate-300">
              <span>Showing demo blueprint —</span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-teal-300 hover:text-teal-200 font-semibold underline underline-offset-2"
              >
                open your .DWG / .DXF
              </button>
            </div>
          )}

          {/* Snap Controls Floating Bar (Endpoint, Midpoint, Center only) */}
          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1 p-1 rounded-lg bg-[#0f1622]/92 border border-slate-800 shadow-lg">
            <span className="text-[10.5px] font-semibold text-slate-500 px-1.5 uppercase tracking-wider">
              Snap
            </span>
            <button
              type="button"
              onClick={() => setSnapConfig((s) => ({ ...s, endpoint: !s.endpoint }))}
              className={`h-6 px-2 rounded flex items-center gap-1 text-[11px] font-medium transition-colors ${
                snapConfig.endpoint
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <ViewerSnapEndIcon size={12} />
              <span>End</span>
            </button>
            <button
              type="button"
              onClick={() => setSnapConfig((s) => ({ ...s, midpoint: !s.midpoint }))}
              className={`h-6 px-2 rounded flex items-center gap-1 text-[11px] font-medium transition-colors ${
                snapConfig.midpoint
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <ViewerSnapMidIcon size={12} />
              <span>Mid</span>
            </button>
            <button
              type="button"
              onClick={() => setSnapConfig((s) => ({ ...s, center: !s.center }))}
              className={`h-6 px-2 rounded flex items-center gap-1 text-[11px] font-medium transition-colors ${
                snapConfig.center
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <ViewerSnapCenterIcon size={12} />
              <span>Center</span>
            </button>
          </div>
        </div>

        {/* Right Side Layers & Measurements Panel */}
        {layersOpen && (
          <aside className="w-72 shrink-0 flex flex-col bg-[#0f1622] border-l border-slate-800 overflow-hidden z-20">
            {/* Layers Section */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800">
              <span className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-300">
                Layers ({doc.layers.length})
              </span>
              <div className="flex items-center gap-1.5 text-[10.5px]">
                <button
                  type="button"
                  onClick={() => setVisibleLayerIds(new Set(doc.layers.map((l) => l.id)))}
                  className="text-teal-300 hover:text-teal-200"
                >
                  All On
                </button>
                <span className="text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => setVisibleLayerIds(new Set())}
                  className="text-slate-400 hover:text-slate-200"
                >
                  All Off
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto cad-scroll p-2 space-y-0.5">
              {doc.layers.map((layer) => {
                const isVis = visibleLayerIds.has(layer.id);
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => toggleLayer(layer.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-[12px] transition-colors ${
                      isVis
                        ? 'text-slate-200 hover:bg-slate-800/80'
                        : 'text-slate-500 hover:bg-slate-800/40'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                        style={{
                          backgroundColor: layer.color,
                          opacity: isVis ? 1 : 0.3,
                        }}
                      />
                      <span className={`truncate ${isVis ? 'font-medium' : 'line-through'}`}>
                        {layer.name}
                      </span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-cad text-[10px] text-slate-500 tabular-nums">
                        {layer.entityCount}
                      </span>
                      {isVis ? (
                        <ViewerEyeIcon size={14} className="text-teal-300" />
                      ) : (
                        <ViewerEyeOffIcon size={14} className="text-slate-600" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Measurements Section */}
            <div className="border-t border-slate-800 flex flex-col max-h-[42%]">
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800/80">
                <span className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-300">
                  Measurements ({measurements.length})
                </span>
                {measurements.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMeasurements([])}
                    className="text-[10.5px] text-rose-400 hover:text-rose-300 flex items-center gap-1"
                  >
                    <ViewerTrashIcon size={11} />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div className="overflow-y-auto cad-scroll p-2 space-y-1.5 text-[11.5px]">
                {measurements.length === 0 ? (
                  <div className="text-slate-500 px-1 py-2 leading-relaxed">
                    Choose <span className="text-sky-300">Distance</span> or{' '}
                    <span className="text-teal-300">Area</span> above and click snapped vertices on the drawing.
                  </div>
                ) : (
                  measurements.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-lg bg-slate-900/90 border border-slate-800 p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[10.5px] font-semibold uppercase tracking-wider ${
                            m.kind === 'area' ? 'text-teal-300' : 'text-sky-300'
                          }`}
                        >
                          {m.kind === 'area' ? 'Area' : 'Distance'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMeasurements((prev) => prev.filter((item) => item.id !== m.id))
                          }
                          className="text-slate-500 hover:text-rose-400"
                          title="Delete measurement"
                        >
                          <ViewerCloseIcon size={11} />
                        </button>
                      </div>
                      {m.kind === 'distance' ? (
                        <>
                          <div className="font-mono-cad text-[13px] font-semibold text-white tabular-nums">
                            {formatLength(m.totalLength, doc.units)}
                          </div>
                          <div className="font-mono-cad text-[10px] text-slate-400 tabular-nums">
                            ΔX {m.dx.toFixed(2)} · ΔY {m.dy.toFixed(2)} · {m.angleDeg.toFixed(1)}°
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="font-mono-cad text-[13px] font-semibold text-white tabular-nums">
                            {formatArea(m.area, doc.units)}
                          </div>
                          <div className="font-mono-cad text-[10px] text-slate-400 tabular-nums">
                            Perimeter {formatLength(m.perimeter, doc.units)}
                          </div>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Status Bar */}
      <footer className="h-7 px-3 flex items-center justify-between gap-3 bg-[#0f1622] border-t border-slate-800 text-[11px] text-slate-400 shrink-0">
        <div className="truncate">{statusPrompt}</div>
        <div className="flex items-center gap-3 font-mono-cad text-[10.5px] tabular-nums shrink-0">
          <span className="hidden md:inline text-slate-500">
            {visibleCount}/{doc.entities.length} visible · {doc.parsedVia}
          </span>
          <span className="text-slate-200 min-w-[140px] text-right">
            {cursorWorld
              ? `X ${cursorWorld.x.toFixed(2)}  Y ${cursorWorld.y.toFixed(2)}`
              : 'X 0.00  Y 0.00'}
          </span>
        </div>
      </footer>
    </div>
  );
};
