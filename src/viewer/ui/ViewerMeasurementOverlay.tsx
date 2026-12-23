import React from 'react';
import { worldToScreen } from '../renderer/viewerRenderer';
import type { ViewerCamera, ViewerEntity, ViewerPoint } from '../types';
import {
  createAngleMeasurement,
  createAreaMeasurement,
  createDistanceMeasurement,
  createPolylineDistanceMeasurement,
  formatAngleDeg,
  formatAreaValue,
  formatLengthValue,
  type ExtendedSnapResult,
  type MeasureUnitSettings,
  type ViewerMeasureItem,
} from './viewerMeasurements';

export type ActiveMeasureOverlayMode =
  | 'distance'
  | 'polyline_distance'
  | 'area'
  | 'angle'
  | 'radius'
  | 'calibrate'
  | null;

interface ViewerMeasurementOverlayProps {
  camera: ViewerCamera;
  width: number;
  height: number;
  unitSettings: MeasureUnitSettings;
  measurements: readonly ViewerMeasureItem[];
  activeMode: ActiveMeasureOverlayMode;
  activePoints: readonly ViewerPoint[];
  calibrationPoints: readonly ViewerPoint[];
  cursorWorld: ViewerPoint | null;
  snapResult: ExtendedSnapResult | null;
  hoveredCircleOrArc: Extract<ViewerEntity, { type: 'circle' | 'arc' }> | null;
}

const LabelBadge: React.FC<{ x: number; y: number; text: string; color: string }> = ({
  x,
  y,
  text,
  color,
}) => {
  const estW = Math.max(46, text.length * 6.5 + 14);
  const h = 19;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-estW * 0.5}
        y={-h * 0.5}
        width={estW}
        height={h}
        rx={4}
        fill="rgba(10, 15, 24, 0.92)"
        stroke={color}
        strokeWidth={1.1}
      />
      <text
        x={0}
        y={0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={color}
        fontSize={10.5}
        fontWeight={600}
        style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
      >
        {text}
      </text>
    </g>
  );
};

function renderMeasureItem(
  m: ViewerMeasureItem,
  camera: ViewerCamera,
  w: number,
  h: number,
  settings: MeasureUnitSettings,
  isPreview: boolean
): React.ReactNode {
  const s = (pt: ViewerPoint) => worldToScreen(pt, camera, w, h);
  const dash = isPreview ? '5 4' : undefined;

  if (m.kind === 'distance' && m.points.length >= 2) {
    const a = s(m.points[0]);
    const b = s(m.points[1]);
    const col = '#38bdf8';
    return (
      <g key={m.id}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={col} strokeWidth={1.8} strokeDasharray={dash} />
        <circle cx={a.x} cy={a.y} r={3.5} fill="#0b0f17" stroke={col} strokeWidth={1.6} />
        <circle cx={b.x} cy={b.y} r={3.5} fill="#0b0f17" stroke={col} strokeWidth={1.6} />
        <LabelBadge
          x={(a.x + b.x) * 0.5}
          y={(a.y + b.y) * 0.5 - 14}
          text={formatLengthValue(m.rawLength, settings)}
          color={col}
        />
      </g>
    );
  }

  if (m.kind === 'polyline_distance' && m.points.length >= 2) {
    const pts = m.points.map(s);
    const col = '#22d3ee';
    const d = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    return (
      <g key={m.id}>
        <polyline points={d} fill="none" stroke={col} strokeWidth={1.8} strokeDasharray={dash} />
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3.2} fill="#0b0f17" stroke={col} strokeWidth={1.5} />
        ))}
        {m.rawSegments.map((seg, i) => {
          const a = pts[i];
          const b = pts[i + 1];
          if (!a || !b || Math.hypot(b.x - a.x, b.y - a.y) < 42) return null;
          return (
            <LabelBadge
              key={i}
              x={(a.x + b.x) * 0.5}
              y={(a.y + b.y) * 0.5 - 12}
              text={formatLengthValue(seg, settings)}
              color="#7dd3fc"
            />
          );
        })}
        <LabelBadge
          x={last.x}
          y={last.y - 20}
          text={`Σ ${formatLengthValue(m.rawLength, settings)}`}
          color={col}
        />
      </g>
    );
  }

  if (m.kind === 'area' && m.points.length >= 2) {
    const pts = m.points.map(s);
    const col = '#2dd4bf';
    const d = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const cx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
    const cy = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;
    return (
      <g key={m.id}>
        {pts.length >= 3 ? (
          <polygon
            points={d}
            fill="rgba(45, 212, 191, 0.14)"
            stroke={col}
            strokeWidth={1.8}
            strokeDasharray={dash}
          />
        ) : (
          <polyline points={d} fill="none" stroke={col} strokeWidth={1.8} strokeDasharray={dash} />
        )}
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={3.2} fill="#0b0f17" stroke={col} strokeWidth={1.5} />
        ))}
        {pts.length >= 3 && (
          <>
            <LabelBadge x={cx} y={cy - 10} text={formatAreaValue(m.rawArea, settings)} color={col} />
            <LabelBadge
              x={cx}
              y={cy + 11}
              text={`P ${formatLengthValue(m.rawPerimeter, settings)}`}
              color="#99f6e4"
            />
          </>
        )}
      </g>
    );
  }

  if (m.kind === 'angle' && m.points.length >= 2) {
    const col = '#fbbf24';
    const p1 = s(m.points[0]);
    const v = s(m.points[1]);
    const p2 = m.points[2] ? s(m.points[2]) : null;
    let arcEl: React.ReactNode = null;
    let labelPt = { x: v.x + 28, y: v.y - 22 };

    if (p2 && m.rayAngle1 !== undefined && m.rayAngle2 !== undefined) {
      const rPx = Math.max(22, Math.min(44, Math.min(Math.hypot(p1.x - v.x, p1.y - v.y), Math.hypot(p2.x - v.x, p2.y - v.y)) * 0.45));
      const a1 = -m.rayAngle1; // screen Y inverted
      const a2 = -m.rayAngle2;
      const twoPi = Math.PI * 2;
      const diffCcw = ((a2 - a1) % twoPi + twoPi) % twoPi;
      const sweepFlag = diffCcw <= Math.PI ? 1 : 0;
      const arcStart = { x: v.x + Math.cos(a1) * rPx, y: v.y + Math.sin(a1) * rPx };
      const arcEnd = { x: v.x + Math.cos(a2) * rPx, y: v.y + Math.sin(a2) * rPx };
      arcEl = (
        <path
          d={`M ${arcStart.x} ${arcStart.y} A ${rPx} ${rPx} 0 0 ${sweepFlag} ${arcEnd.x} ${arcEnd.y}`}
          fill="none"
          stroke={col}
          strokeWidth={1.6}
          strokeDasharray={dash}
        />
      );
      const midDelta = diffCcw <= Math.PI ? diffCcw * 0.5 : -(twoPi - diffCcw) * 0.5;
      const midAng = a1 + midDelta;
      labelPt = {
        x: v.x + Math.cos(midAng) * (rPx + 20),
        y: v.y + Math.sin(midAng) * (rPx + 20),
      };
    }

    return (
      <g key={m.id}>
        <line x1={v.x} y1={v.y} x2={p1.x} y2={p1.y} stroke={col} strokeWidth={1.7} strokeDasharray={dash} />
        {p2 && <line x1={v.x} y1={v.y} x2={p2.x} y2={p2.y} stroke={col} strokeWidth={1.7} strokeDasharray={dash} />}
        {arcEl}
        <circle cx={v.x} cy={v.y} r={3.5} fill="#0b0f17" stroke={col} strokeWidth={1.6} />
        <circle cx={p1.x} cy={p1.y} r={3} fill="#0b0f17" stroke={col} strokeWidth={1.5} />
        {p2 && <circle cx={p2.x} cy={p2.y} r={3} fill="#0b0f17" stroke={col} strokeWidth={1.5} />}
        {p2 && (
          <LabelBadge
            x={labelPt.x}
            y={labelPt.y}
            text={formatAngleDeg(m.angleDeg, Math.min(2, settings.decimals))}
            color={col}
          />
        )}
      </g>
    );
  }

  if (m.kind === 'radius' && m.points.length >= 2 && m.diameter !== undefined) {
    const c = s(m.points[0]);
    const rim = s(m.points[1]);
    const col = '#c084fc';
    const text = `R ${formatLengthValue(m.rawLength, settings)}  Ø ${formatLengthValue(m.diameter, settings)}`;
    return (
      <g key={m.id}>
        <line x1={c.x} y1={c.y} x2={rim.x} y2={rim.y} stroke={col} strokeWidth={1.8} strokeDasharray={dash} />
        <circle cx={c.x} cy={c.y} r={3.5} fill="#0b0f17" stroke={col} strokeWidth={1.6} />
        <circle cx={rim.x} cy={rim.y} r={3.5} fill={col} />
        <LabelBadge x={(c.x + rim.x) * 0.5} y={(c.y + rim.y) * 0.5 - 15} text={text} color={col} />
      </g>
    );
  }

  return null;
}

function renderSnapMarker(
  snap: ExtendedSnapResult,
  camera: ViewerCamera,
  w: number,
  h: number
): React.ReactNode {
  const sp = worldToScreen(snap.point, camera, w, h);
  if (snap.kind === 'endpoint') {
    const col = '#34d399';
    return (
      <g>
        <rect x={sp.x - 6} y={sp.y - 6} width={12} height={12} fill="rgba(52,211,153,0.16)" stroke={col} strokeWidth={2} />
        <LabelBadge x={sp.x} y={sp.y - 22} text="Endpoint" color={col} />
      </g>
    );
  }
  if (snap.kind === 'midpoint') {
    const col = '#fbbf24';
    return (
      <g>
        <polygon
          points={`${sp.x},${sp.y - 7.5} ${sp.x + 7},${sp.y + 5.5} ${sp.x - 7},${sp.y + 5.5}`}
          fill="rgba(251,191,36,0.16)"
          stroke={col}
          strokeWidth={2}
        />
        <LabelBadge x={sp.x} y={sp.y - 23} text="Midpoint" color={col} />
      </g>
    );
  }
  if (snap.kind === 'center') {
    const col = '#38bdf8';
    return (
      <g>
        <circle cx={sp.x} cy={sp.y} r={7} fill="rgba(56,189,248,0.15)" stroke={col} strokeWidth={2} />
        <circle cx={sp.x} cy={sp.y} r={2} fill={col} />
        <LabelBadge x={sp.x} y={sp.y - 23} text="Center" color={col} />
      </g>
    );
  }
  // Intersection X marker
  const col = '#f472b6';
  return (
    <g>
      <circle cx={sp.x} cy={sp.y} r={9} fill="rgba(244,114,182,0.12)" stroke="none" />
      <line x1={sp.x - 6.5} y1={sp.y - 6.5} x2={sp.x + 6.5} y2={sp.y + 6.5} stroke={col} strokeWidth={2.2} strokeLinecap="round" />
      <line x1={sp.x + 6.5} y1={sp.y - 6.5} x2={sp.x - 6.5} y2={sp.y + 6.5} stroke={col} strokeWidth={2.2} strokeLinecap="round" />
      <LabelBadge x={sp.x} y={sp.y - 23} text="Intersection" color={col} />
    </g>
  );
}

export const ViewerMeasurementOverlay: React.FC<ViewerMeasurementOverlayProps> = ({
  camera,
  width,
  height,
  unitSettings,
  measurements,
  activeMode,
  activePoints,
  calibrationPoints,
  cursorWorld,
  snapResult,
  hoveredCircleOrArc,
}) => {
  const previewPt = snapResult?.point || cursorWorld;
  let previewItem: ViewerMeasureItem | null = null;

  if (activeMode === 'distance' && activePoints.length === 1 && previewPt) {
    previewItem = createDistanceMeasurement(activePoints[0], previewPt, 'preview_dist');
  } else if (activeMode === 'polyline_distance' && activePoints.length >= 1) {
    const pts = previewPt ? [...activePoints, previewPt] : [...activePoints];
    if (pts.length >= 2) previewItem = createPolylineDistanceMeasurement(pts, 'preview_pldist');
  } else if (activeMode === 'area' && activePoints.length >= 1) {
    const pts = previewPt ? [...activePoints, previewPt] : [...activePoints];
    if (pts.length >= 2) previewItem = createAreaMeasurement(pts, 'preview_area');
  } else if (activeMode === 'angle' && activePoints.length >= 1) {
    if (activePoints.length === 1 && previewPt) {
      previewItem = createAngleMeasurement(activePoints[0], previewPt, activePoints[0], 'preview_ang');
    } else if (activePoints.length === 2 && previewPt) {
      previewItem = createAngleMeasurement(activePoints[0], activePoints[1], previewPt, 'preview_ang');
    }
  }

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-10"
      viewBox={`0 0 ${Math.max(1, width)} ${Math.max(1, height)}`}
    >
      {/* Saved measurements */}
      {measurements.map((m) => renderMeasureItem(m, camera, width, height, unitSettings, false))}

      {/* Active preview */}
      {previewItem && renderMeasureItem(previewItem, camera, width, height, unitSettings, true)}

      {/* Calibration 2-point rubber-band */}
      {activeMode === 'calibrate' && calibrationPoints.length >= 1 && (() => {
        const a = worldToScreen(calibrationPoints[0], camera, width, height);
        const endW = calibrationPoints[1] || previewPt;
        if (!endW) return <circle cx={a.x} cy={a.y} r={4} fill="#fb923c" />;
        const b = worldToScreen(endW, camera, width, height);
        const raw = Math.hypot(endW.x - calibrationPoints[0].x, endW.y - calibrationPoints[0].y);
        return (
          <g>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fb923c" strokeWidth={2.2} strokeDasharray="6 4" />
            <circle cx={a.x} cy={a.y} r={4.5} fill="#0b0f17" stroke="#fb923c" strokeWidth={2} />
            <circle cx={b.x} cy={b.y} r={4.5} fill="#0b0f17" stroke="#fb923c" strokeWidth={2} />
            <LabelBadge
              x={(a.x + b.x) * 0.5}
              y={(a.y + b.y) * 0.5 - 15}
              text={`Calibrate: ${raw.toFixed(2)} raw`}
              color="#fb923c"
            />
          </g>
        );
      })()}

      {/* Highlight hovered circle or arc when Radius/Diameter tool is active */}
      {activeMode === 'radius' && hoveredCircleOrArc && (() => {
        const c = worldToScreen(hoveredCircleOrArc.center, camera, width, height);
        const r = Math.max(2, hoveredCircleOrArc.radius * camera.zoom);
        if (hoveredCircleOrArc.type === 'circle') {
          return <circle cx={c.x} cy={c.y} r={r} fill="none" stroke="#c084fc" strokeWidth={2.5} strokeDasharray="6 4" />;
        }
        const p1 = {
          x: c.x + Math.cos(hoveredCircleOrArc.startAngle) * r,
          y: c.y - Math.sin(hoveredCircleOrArc.startAngle) * r,
        };
        const p2 = {
          x: c.x + Math.cos(hoveredCircleOrArc.endAngle) * r,
          y: c.y - Math.sin(hoveredCircleOrArc.endAngle) * r,
        };
        const twoPi = Math.PI * 2;
        const span = hoveredCircleOrArc.ccw
          ? ((hoveredCircleOrArc.endAngle - hoveredCircleOrArc.startAngle) % twoPi + twoPi) % twoPi
          : ((hoveredCircleOrArc.startAngle - hoveredCircleOrArc.endAngle) % twoPi + twoPi) % twoPi;
        const largeArc = span > Math.PI ? 1 : 0;
        const sweep = hoveredCircleOrArc.ccw ? 0 : 1;
        return (
          <path
            d={`M ${p1.x} ${p1.y} A ${r} ${r} 0 ${largeArc} ${sweep} ${p2.x} ${p2.y}`}
            fill="none"
            stroke="#c084fc"
            strokeWidth={2.5}
            strokeDasharray="6 4"
          />
        );
      })()}

      {/* Live OSNAP marker */}
      {snapResult && renderSnapMarker(snapResult, camera, width, height)}
    </svg>
  );
};
