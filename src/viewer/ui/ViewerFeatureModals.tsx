import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ViewerDocument } from '../types';
import { project3DPoint, type ViewerTextMatch } from './viewerAnalysis';
import { ViewerCloseIcon, ViewerCubeIcon, ViewerSearchIcon } from './ViewerIcons';

export const ViewerAboutModal: React.FC<{
  open: boolean;
  doc: ViewerDocument;
  onClose: () => void;
  onOpenAcknowledgements: () => void;
}> = ({ open, doc, onClose, onOpenAcknowledgements }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="About CAD Master Viewer"
        className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0f1622] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="h-11 px-4 flex items-center justify-between border-b border-slate-800">
          <h2 className="text-[13px] font-semibold">About CAD Master Viewer</h2>
          <button
            type="button"
            aria-label="Close About"
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ViewerCloseIcon size={14} />
          </button>
        </div>
        <div className="p-4 space-y-3 text-[12px] text-slate-300">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#091833] border border-sky-400/40 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="./app-icon.png"
                alt="CAD Master"
                className="w-11 h-11 object-cover"
              />
            </div>
            <div>
              <div className="text-[13.5px] font-bold text-white">CAD Master DWG/DXF Viewer</div>
              <div className="text-[11px] text-teal-300">Read-Only Inspection, Measure, Review &amp; Plot</div>
            </div>
          </div>
          <p className="text-slate-400 leading-relaxed">
            High-precision browser-based CAD viewer supporting DWG &amp; DXF inspection, 4-mode OSNAP measurements, scale calibration, redline markups, drawing comparison, 3D orbit preview, vector PDF plotting, and DXF export.
          </p>
          <div className="rounded-lg border border-slate-800 bg-[#0b1220] px-3 py-2 text-[11px] font-mono text-slate-400 space-y-1">
            <div>Active File: <span className="text-slate-200">{doc.filename}</span></div>
            <div>Format: <span className="text-slate-200">{doc.format.toUpperCase()}</span> · Units: <span className="text-slate-200">{doc.units}</span></div>
            <div>Entities: <span className="text-slate-200">{doc.entities.length}</span> · Layers: <span className="text-slate-200">{doc.layers.length}</span></div>
          </div>
          <div className="pt-2 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAcknowledgements();
              }}
              className="h-8 px-3 rounded-md border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 text-[11.5px] font-medium transition-colors"
            >
              Open Source Acknowledgements…
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11.5px] font-medium transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ViewerGuideModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;
  const sections = [
    {
      title: 'Navigation & Inspection',
      items: [
        'Scroll wheel zooms centered on the cursor; double-click or press Z to fit drawing extents.',
        'Drag with Middle Mouse, Space + Drag, or Pan mode (P) to pan smoothly.',
        'Click any object in Select mode (S) to inspect layer, geometry, and coordinates in Properties.',
      ],
    },
    {
      title: 'Measurements & Scale Calibration',
      items: [
        'Measure Distance (D), Polyline Distance, Area & Perimeter (A), Angle, and Radius / Diameter.',
        'Toggle END, MID, CEN, and INT snaps on the bottom status bar for exact vertex picking.',
        'Use Calibrate Scale to define a known real-world span and automatically convert all measurements.',
      ],
    },
    {
      title: 'Review, Compare & Redline',
      items: [
        'Redline & Markup lets you place notes, callout lines, or revision clouds on the drawing without altering source bytes.',
        'Undo (Ctrl+Z) and Redo (Ctrl+Y) step cleanly through measurements and redline markups.',
        'Compare Drawings overlays a second DWG/DXF file with added (green) and removed (red) segments highlighted.',
      ],
    },
    {
      title: 'Output, PDF & 3D Preview',
      items: [
        'Export DXF, Export Vector PDF, Save Copy (JSON + DXF + Markups), Print / Plot Sheet, and 2-Sheet Batch Plot all run locally.',
        '3D Orbit View previews your drawing in interactive isometric/orbit space with layer elevation separation.',
        'Find Text (Ctrl+F) searches every visible annotation and zooms directly to matches.',
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Viewer Guide"
        className="w-full max-w-xl max-h-[84vh] flex flex-col rounded-xl border border-slate-700 bg-[#0f1622] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="h-11 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <h2 className="text-[13px] font-semibold">CAD Master Viewer Guide</h2>
          <button
            type="button"
            aria-label="Close Viewer Guide"
            onClick={onClose}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ViewerCloseIcon size={14} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto cad-scroll p-4 space-y-4">
          {sections.map((sec) => (
            <section key={sec.title} className="rounded-lg border border-slate-800 bg-[#0b1220] p-3">
              <h3 className="text-[11.5px] font-semibold uppercase tracking-wider text-teal-300 mb-2">
                {sec.title}
              </h3>
              <ul className="space-y-1.5 text-[12px] text-slate-300 list-disc pl-4">
                {sec.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ViewerFindTextBar: React.FC<{
  open: boolean;
  query: string;
  matches: ViewerTextMatch[];
  activeIndex: number;
  onChangeQuery: (q: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}> = ({ open, query, matches, activeIndex, onChangeQuery, onPrev, onNext, onClose }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;
  return (
    <div
      role="search"
      aria-label="Find text in drawing"
      className="absolute top-3 right-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-600 bg-[#0f172a]/95 shadow-2xl backdrop-blur-sm"
    >
      <ViewerSearchIcon size={14} className="text-slate-400 shrink-0" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => onChangeQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (e.shiftKey) onPrev();
            else onNext();
          } else if (e.key === 'Escape') {
            onClose();
          }
        }}
        placeholder="Find text…"
        className="w-40 bg-transparent text-[12px] text-slate-100 placeholder-slate-500 focus:outline-none"
      />
      <span className="font-mono text-[10.5px] text-slate-400 whitespace-nowrap px-1">
        {query.trim() ? `${matches.length > 0 ? activeIndex + 1 : 0}/${matches.length}` : ''}
      </span>
      <button
        type="button"
        disabled={matches.length === 0}
        onClick={onPrev}
        title="Previous match (Shift+Enter)"
        className="h-6 px-1.5 rounded text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-35"
      >
        Prev
      </button>
      <button
        type="button"
        disabled={matches.length === 0}
        onClick={onNext}
        title="Next match (Enter)"
        className="h-6 px-1.5 rounded text-[11px] text-slate-300 hover:bg-slate-800 disabled:opacity-35"
      >
        Next
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close find bar"
        className="h-6 w-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
      >
        <ViewerCloseIcon size={12} />
      </button>
    </div>
  );
};

export const ViewerRedlineNoteModal: React.FC<{
  open: boolean;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}> = ({ open, onSubmit, onCancel }) => {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (open) {
      setText('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(text.trim() || 'Review note');
        }}
        className="w-full max-w-sm rounded-xl border border-rose-500/40 bg-[#0f1622] p-4 shadow-2xl space-y-3"
      >
        <div className="text-[13px] font-semibold text-white">Add Redline Note</div>
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g., Verify clearance dimension…"
          className="w-full h-9 px-3 rounded-lg bg-[#0b1220] border border-slate-700 text-[12px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-rose-400"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3 rounded-md bg-slate-800 hover:bg-slate-700 text-[11.5px] text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-8 px-3 rounded-md bg-rose-500 hover:bg-rose-400 text-[11.5px] font-semibold text-white"
          >
            Place Note
          </button>
        </div>
      </form>
    </div>
  );
};

export const ViewerOrbit3DModal: React.FC<{
  open: boolean;
  doc: ViewerDocument;
  layerVisibility: Record<string, boolean>;
  onClose: () => void;
}> = ({ open, doc, layerVisibility, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [yawDeg, setYawDeg] = useState(35);
  const [pitchDeg, setPitchDeg] = useState(32);
  const [zoom, setZoom] = useState(1);
  const [layerSpread, setLayerSpread] = useState(1);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  const layerIndex = useMemo(
    () => new Map(doc.layers.map((l, idx) => [l.id, idx])),
    [doc.layers]
  );
  const layerColor = useMemo(
    () => new Map(doc.layers.map((l) => [l.id, l.color || '#38bdf8'])),
    [doc.layers]
  );

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    const bbox = doc.bbox ?? { minX: 0, minY: 0, maxX: 100, maxY: 100 };
    const cx = (bbox.minX + bbox.maxX) / 2;
    const cy = (bbox.minY + bbox.maxY) / 2;
    const span = Math.max(1e-3, bbox.maxX - bbox.minX, bbox.maxY - bbox.minY);
    const scale = (Math.min(w, h) * 0.68 * zoom) / span;
    const zStep = span * 0.03 * layerSpread;
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;

    const project = (x: number, y: number, z: number) => {
      const p = project3DPoint(x - cx, y - cy, z, yaw, pitch);
      return { x: w / 2 + p.x * scale, y: h / 2 - p.y * scale };
    };

    // Subtle ground grid
    ctx.strokeStyle = 'rgba(56,189,248,0.12)';
    ctx.lineWidth = 1;
    const half = span * 0.6;
    const steps = 6;
    for (let i = -steps; i <= steps; i++) {
      const t = (i / steps) * half;
      const a1 = project(cx - half, cy + t, 0);
      const a2 = project(cx + half, cy + t, 0);
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.stroke();

      const b1 = project(cx + t, cy - half, 0);
      const b2 = project(cx + t, cy + half, 0);
      ctx.beginPath();
      ctx.moveTo(b1.x, b1.y);
      ctx.lineTo(b2.x, b2.y);
      ctx.stroke();
    }

    // Draw visible entities lifted cleanly by layer index for depth clarity
    ctx.lineWidth = 1.25;
    for (const ent of doc.entities) {
      if (layerVisibility[ent.layerId] === false) continue;
      const z = (layerIndex.get(ent.layerId) ?? 0) * zStep;
      ctx.strokeStyle = ent.color || layerColor.get(ent.layerId) || '#38bdf8';

      if (ent.type === 'line') {
        const a = project(ent.p1.x, ent.p1.y, z);
        const b = project(ent.p2.x, ent.p2.y, z);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      } else if (ent.type === 'polyline' && ent.points.length >= 2) {
        ctx.beginPath();
        const p0 = project(ent.points[0].x, ent.points[0].y, z);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < ent.points.length; i++) {
          const pi = project(ent.points[i].x, ent.points[i].y, z);
          ctx.lineTo(pi.x, pi.y);
        }
        if (ent.closed) ctx.closePath();
        ctx.stroke();
      } else if (ent.type === 'circle') {
        const n = 28;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * Math.PI * 2;
          const p = project(ent.center.x + Math.cos(a) * ent.radius, ent.center.y + Math.sin(a) * ent.radius, z);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      } else if (ent.type === 'arc') {
        const n = 20;
        const twoPi = Math.PI * 2;
        const s = ent.ccw
          ? ((ent.endAngle - ent.startAngle) % twoPi + twoPi) % twoPi
          : -(((ent.startAngle - ent.endAngle) % twoPi + twoPi) % twoPi);
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = ent.startAngle + (s * i) / n;
          const p = project(ent.center.x + Math.cos(a) * ent.radius, ent.center.y + Math.sin(a) * ent.radius, z);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
    }

    // Mini XYZ triad
    const ox = 44;
    const oy = h - 42;
    const triadLen = 24;
    const axes: Array<{ label: string; vec: [number, number, number]; color: string }> = [
      { label: 'X', vec: [1, 0, 0], color: '#ef4444' },
      { label: 'Y', vec: [0, 1, 0], color: '#22c55e' },
      { label: 'Z', vec: [0, 0, 1], color: '#38bdf8' },
    ];
    ctx.font = 'bold 10px monospace';
    for (const ax of axes) {
      const p = project3DPoint(ax.vec[0], ax.vec[1], ax.vec[2], yaw, pitch);
      const ex = ox + p.x * triadLen;
      const ey = oy - p.y * triadLen;
      ctx.strokeStyle = ax.color;
      ctx.fillStyle = ax.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.fillText(ax.label, ex + 4, ey + 3);
    }
  }, [open, doc, layerVisibility, layerIndex, layerColor, yawDeg, pitchDeg, zoom, layerSpread]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[230] flex items-center justify-center p-4 bg-black/70 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="3D Orbit Preview"
        className="w-full max-w-4xl h-[78vh] flex flex-col rounded-xl border border-slate-700 bg-[#0f1622] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="h-11 px-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <ViewerCubeIcon size={16} className="text-sky-400" />
            <h2 className="text-[13px] font-semibold">3D Orbit Preview — {doc.filename}</h2>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['SW Iso', 35, 32],
                ['SE Iso', -45, 32],
                ['Top', 0, 90],
                ['Front', 0, 0],
              ] as const
            ).map(([label, y, p]) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setYawDeg(y);
                  setPitchDeg(p);
                }}
                className="h-6 px-2 rounded border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-[10.5px] text-slate-200"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setYawDeg(35);
                setPitchDeg(32);
                setZoom(1);
                setLayerSpread(1);
              }}
              className="h-6 px-2 rounded border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-[10.5px] text-sky-200"
            >
              Reset
            </button>
            <button
              type="button"
              aria-label="Close 3D Orbit Preview"
              onClick={onClose}
              className="w-7 h-7 rounded-md flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 ml-1"
            >
              <ViewerCloseIcon size={14} />
            </button>
          </div>
        </div>
        <div className="flex-1 relative min-h-0">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
              dragRef.current = { x: e.clientX, y: e.clientY, yaw: yawDeg, pitch: pitchDeg };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              setYawDeg(dragRef.current.yaw - dx * 0.45);
              setPitchDeg(Math.max(-89, Math.min(89, dragRef.current.pitch + dy * 0.45)));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onWheel={(e) => {
              e.preventDefault();
              setZoom((z) => Math.max(0.35, Math.min(4, z * (e.deltaY < 0 ? 1.12 : 0.89))));
            }}
            className="w-full h-full block cursor-grab active:cursor-grabbing"
          />
          <div className="absolute bottom-3 right-3 px-3 py-2 rounded-lg border border-slate-700 bg-[#0b1220]/90 flex items-center gap-3 text-[11px] text-slate-300">
            <span>Drag to orbit · Scroll to zoom</span>
            <label className="flex items-center gap-1.5">
              <span className="text-slate-400">Layer Z</span>
              <input
                type="range"
                min={0}
                max={3}
                step={0.1}
                value={layerSpread}
                onChange={(e) => setLayerSpread(Number(e.target.value))}
                className="w-20 accent-sky-400"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
