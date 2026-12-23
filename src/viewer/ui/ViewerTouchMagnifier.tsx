import React, { useEffect, useRef } from 'react';
import type { ViewerPoint } from '../types';
import { computeMagnifierPosition } from './touchGeometry';
import type { ExtendedSnapResult } from './viewerMeasurements';

interface ViewerTouchMagnifierProps {
  sourceCanvas: HTMLCanvasElement | null;
  fingerScreen: ViewerPoint;
  worldPoint: ViewerPoint | null;
  snapResult: ExtendedSnapResult | null;
  viewportW: number;
  viewportH: number;
  decimals: number;
}

const LOUPE_SIZE = 136;
const ZOOM_FACTOR = 2.75;

const SNAP_STYLE: Record<ExtendedSnapResult['kind'], { color: string; label: string }> = {
  endpoint: { color: '#34d399', label: 'Endpoint' },
  midpoint: { color: '#fbbf24', label: 'Midpoint' },
  center: { color: '#38bdf8', label: 'Center' },
  intersection: { color: '#f472b6', label: 'Intersection' },
};

/**
 * Circular magnifier loupe drawn above the finger while aiming in measure mode.
 * Displays a zoomed live crop of the real CAD canvas, crosshair, and snap indicator.
 */
export const ViewerTouchMagnifier: React.FC<ViewerTouchMagnifierProps> = ({
  sourceCanvas,
  fingerScreen,
  worldPoint,
  snapResult,
  viewportW,
  viewportH,
  decimals,
}) => {
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const out = loupeCanvasRef.current;
    if (!out || !sourceCanvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = Math.floor(LOUPE_SIZE * dpr);
    if (out.width !== px || out.height !== px) {
      out.width = px;
      out.height = px;
    }
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

    const rect = sourceCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const scaleX = sourceCanvas.width / rect.width;
    const scaleY = sourceCanvas.height / rect.height;
    const sampleCssW = LOUPE_SIZE / ZOOM_FACTOR;
    const sampleCssH = LOUPE_SIZE / ZOOM_FACTOR;
    const sx = (fingerScreen.x - sampleCssW * 0.5) * scaleX;
    const sy = (fingerScreen.y - sampleCssH * 0.5) * scaleY;
    const sw = sampleCssW * scaleX;
    const sh = sampleCssH * scaleY;

    try {
      ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, LOUPE_SIZE, LOUPE_SIZE);
    } catch {
      // Ignore transient canvas sizing issues
    }
  }, [sourceCanvas, fingerScreen.x, fingerScreen.y]);

  const pos = computeMagnifierPosition({
    fingerX: fingerScreen.x,
    fingerY: fingerScreen.y,
    viewportW,
    viewportH,
    loupeSize: LOUPE_SIZE,
    offsetY: 112,
  });

  const snapInfo = snapResult ? SNAP_STYLE[snapResult.kind] : null;
  const ringColor = snapInfo ? snapInfo.color : '#2dd4bf';
  const target = snapResult?.point || worldPoint;
  const d = Math.max(0, Math.min(3, decimals));

  return (
    <div
      aria-hidden="true"
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        width: `${LOUPE_SIZE}px`,
      }}
      className="pointer-events-none fixed z-50 flex flex-col items-center gap-1.5"
    >
      <div
        style={{ width: `${LOUPE_SIZE}px`, height: `${LOUPE_SIZE}px`, borderColor: ringColor }}
        className="relative rounded-full overflow-hidden border-[2.5px] shadow-2xl bg-[#0b0f17]"
      >
        <canvas ref={loupeCanvasRef} className="w-full h-full block" />

        {/* Crosshair + Snap Marker overlay centered in loupe */}
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 136 136">
          <line x1="68" y1="0" x2="68" y2="54" stroke="rgba(226,232,240,0.45)" strokeWidth="1" />
          <line x1="68" y1="82" x2="68" y2="136" stroke="rgba(226,232,240,0.45)" strokeWidth="1" />
          <line x1="0" y1="68" x2="54" y2="68" stroke="rgba(226,232,240,0.45)" strokeWidth="1" />
          <line x1="82" y1="68" x2="136" y2="68" stroke="rgba(226,232,240,0.45)" strokeWidth="1" />

          {!snapResult && (
            <>
              <line x1="60" y1="68" x2="76" y2="68" stroke="#2dd4bf" strokeWidth="1.6" />
              <line x1="68" y1="60" x2="68" y2="76" stroke="#2dd4bf" strokeWidth="1.6" />
            </>
          )}

          {snapResult?.kind === 'endpoint' && (
            <rect x="60" y="60" width="16" height="16" fill="rgba(52,211,153,0.18)" stroke="#34d399" strokeWidth="2.2" />
          )}
          {snapResult?.kind === 'midpoint' && (
            <polygon points="68,58 78,76 58,76" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" strokeWidth="2.2" />
          )}
          {snapResult?.kind === 'center' && (
            <>
              <circle cx="68" cy="68" r="9" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="2.2" />
              <circle cx="68" cy="68" r="2.2" fill="#38bdf8" />
            </>
          )}
          {snapResult?.kind === 'intersection' && (
            <>
              <line x1="59" y1="59" x2="77" y2="77" stroke="#f472b6" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="77" y1="59" x2="59" y2="77" stroke="#f472b6" strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}
        </svg>
      </div>

      {/* Crisp label badge beneath loupe */}
      <div className="px-2 py-0.5 rounded-md bg-[#0a0f18]/95 border border-slate-700 text-[10.5px] font-mono tabular-nums text-slate-100 whitespace-nowrap shadow-lg">
        {snapInfo ? (
          <span style={{ color: snapInfo.color }} className="font-semibold">
            {snapInfo.label}
          </span>
        ) : target ? (
          <span>
            {target.x.toFixed(d)}, {target.y.toFixed(d)}
          </span>
        ) : (
          <span>Aim point</span>
        )}
      </div>
    </div>
  );
};
