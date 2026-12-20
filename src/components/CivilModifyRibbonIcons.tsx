/**
 * High-contrast Civil 3D 2027 Modify Ribbon SVG icons matching the reference screenshot.
 */
import React from 'react';

interface IconProps {
  size?: number;
}

/* ── Ground Data ─────────────────────────────────────────── */

export const C3DModPointsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="3.4" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M8 2 V14 M2 8 H14" stroke="#e2e8f0" strokeWidth="1.1" />
  </svg>
);

export const C3DModSurfaceIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="8,2 13.5,6.2 11.4,13 4.6,13 2.5,6.2" fill="#94a3b8" fillOpacity="0.45" stroke="#e2e8f0" strokeWidth="1.05" />
    <path d="M8 2 L7 8.5 L11.4 13 M2.5 6.2 L7 8.5 L13.5 6.2 M4.6 13 L7 8.5" stroke="#cbd5e1" strokeWidth="0.75" />
  </svg>
);

export const C3DModSurveyQueryIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="5" y="2.5" width="6" height="4.5" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
    <circle cx="8" cy="4.7" r="1.2" fill="#38bdf8" />
    <path d="M8 7 V14 M8 8.5 L3.5 14 M8 8.5 L12.5 14" stroke="#e2e8f0" strokeWidth="1.15" strokeLinecap="round" />
    <path d="M2.5 5.5 H4 M12 5.5 H13.5" stroke="#facc15" strokeWidth="1" />
  </svg>
);

export const C3DModAssemblyFlagIcon: React.FC<IconProps> = ({ size = 11 }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none">
    <path d="M3 1.5 V10.5" stroke="#cbd5e1" strokeWidth="1.1" />
    <path d="M3.5 2 H9.5 L8.2 4.5 L9.5 7 H3.5 Z" fill="#94a3b8" stroke="#cbd5e1" strokeWidth="0.6" />
  </svg>
);

/* ── Edit Geometry (Large) ───────────────────────────────── */

export const C3DModInsertPiIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M4 21 Q19 20 21 6" stroke="#e2e8f0" strokeWidth="1.4" />
    <path d="M4 17 V24 M1 20.5 H7.5" stroke="#f8fafc" strokeWidth="1.2" />
    <path d="M21 3 V9 M18 6 H24" stroke="#f8fafc" strokeWidth="1.2" />
    <polygon points="18.5,14.5 22.8,22 14.2,22" fill="#fbbf24" stroke="#78350f" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M18.5 17.5 V20.5" stroke="#fef3c7" strokeWidth="1" />
  </svg>
);

export const C3DModDeletePiIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M4 21 Q19 20 21 6" stroke="#e2e8f0" strokeWidth="1.4" />
    <path d="M4 17 V24 M1 20.5 H7.5" stroke="#f8fafc" strokeWidth="1.2" />
    <path d="M21 3 V9 M18 6 H24" stroke="#f8fafc" strokeWidth="1.2" />
    <path d="M4.5 4.5 L11.5 11.5 M11.5 4.5 L4.5 11.5" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
    <polygon points="18.5,14.5 22.8,22 14.2,22" fill="#fbbf24" stroke="#78350f" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M18.5 17.5 V20.5" stroke="#fef3c7" strokeWidth="1" />
  </svg>
);

/* ── Edit Geometry (4x3 mini grid) ───────────────────────── */

export const C3DGeomBreakIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 13 Q7.5 12 9 8.5 M11.5 5.5 L13.5 2.5" stroke="#cbd5e1" strokeWidth="1.2" strokeDasharray="2 1.2" />
    <path d="M3 9 V14 M1 11.5 H5 M11.5 2 V6 M9.5 4 H13.5" stroke="#f8fafc" strokeWidth="0.9" />
  </svg>
);

export const C3DGeomTrimIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 4 L12.5 13" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M4 12.5 Q9.5 10.5 11.5 3.5" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M11 2 V5 M9.5 3.5 H12.5" stroke="#f8fafc" strokeWidth="0.9" />
  </svg>
);

export const C3DGeomExtendIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 12.5 L8.5 8" stroke="#93c5fd" strokeWidth="1.3" />
    <path d="M8.5 8 L13.5 4.2" stroke="#e2e8f0" strokeWidth="1.1" strokeDasharray="1.8 1.2" />
    <path d="M9.5 2.5 L13.5 10.5" stroke="#cbd5e1" strokeWidth="1.2" />
    <circle cx="8.5" cy="8" r="1.4" fill="#38bdf8" />
  </svg>
);

export const C3DGeomJoinIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 12.5 Q9.5 12 12 3.5" stroke="#93c5fd" strokeWidth="1.2" />
    <path d="M3 12.5 L9 12.5 L13.5 5" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="2 1" />
    <circle cx="8.2" cy="10.2" r="1.3" fill="#4ade80" />
  </svg>
);

export const C3DGeomReverseIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 12.5 Q10.5 12 12.5 3.5" stroke="#93c5fd" strokeWidth="1.3" />
    <path d="M3 8.5 H6.5 M4.7 6.8 V10.2" stroke="#f8fafc" strokeWidth="0.9" />
    <path d="M10.5 3 L13 2 L13.8 4.8" stroke="#facc15" strokeWidth="1" fill="none" />
  </svg>
);

export const C3DGeomEditCurveIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 12.5 H6.5 V12.5 Q12 12.5 12.5 6.5 V3" stroke="#cbd5e1" strokeWidth="1.1" strokeDasharray="1.8 1.2" />
    <path d="M6.5 12.5 L12.5 6.5" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M4.5 11 L4.5 14 M3 12.5 H6" stroke="#f8fafc" strokeWidth="0.9" />
  </svg>
);

export const C3DGeomFilletIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 12.5 A10 10 0 0 1 13.5 12.5" stroke="#e2e8f0" strokeWidth="1.3" />
    <path d="M4.5 12.5 A8 8 0 0 1 11.5 12.5" stroke="#93c5fd" strokeWidth="0.9" />
  </svg>
);

export const C3DGeomFitCurveIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 12 C4 3 8 3 10 10 C11 13 13 12 14 5" stroke="#e2e8f0" strokeWidth="1.25" fill="none" />
  </svg>
);

export const C3DGeomSmoothIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 12 Q8 11 11 4" stroke="#93c5fd" strokeWidth="1.2" strokeDasharray="1.8 1.2" />
    <path d="M3 3 L6.5 6.5 M6.5 3 L3 6.5" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="9.5" cy="9" r="1.3" fill="#4ade80" />
  </svg>
);

export const C3DGeomWeedIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 5.5 H13.5 M2 9 H13.5 M2 12.5 H13.5" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M6.5 3.5 V14 M10 5.5 L12.5 9 L10 12.5" stroke="#e2e8f0" strokeWidth="1.1" />
  </svg>
);

export const C3DGeomSteppedOffsetIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M5 13 A6 6 0 0 1 5 3 M11 3 A6 6 0 0 1 11 13" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M8 2.5 V13.5" stroke="#e2e8f0" strokeWidth="1.2" />
    <circle cx="8" cy="8" r="1.3" fill="#f87171" />
  </svg>
);

export const C3DGeomPEditIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 12.5 L8 8 L13 3.5" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M3.5 3.5 L8 8 L12.5 12.5" stroke="#93c5fd" strokeWidth="1.2" />
    <circle cx="8" cy="8" r="1.5" fill="#facc15" />
  </svg>
);

/* ── Edit Elevations (Large) ─────────────────────────────── */

export const C3DModElevEditorIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <circle cx="14" cy="14" r="10.2" fill="#86efac" stroke="#166534" strokeWidth="0.9" />
  </svg>
);

export const C3DModInsertElevPtIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M4 21 Q19 20 21 6" stroke="#e2e8f0" strokeWidth="1.4" />
    <path d="M4 17 V24 M1 20.5 H7.5" stroke="#f8fafc" strokeWidth="1.2" />
    <path d="M21 3 V9 M18 6 H24" stroke="#f8fafc" strokeWidth="1.2" />
    <circle cx="17.5" cy="16.5" r="4.2" fill="#86efac" stroke="#166534" strokeWidth="0.9" />
  </svg>
);

export const C3DModDeleteElevPtIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M4 21 Q19 20 21 6" stroke="#e2e8f0" strokeWidth="1.4" />
    <path d="M4 17 V24 M1 20.5 H7.5" stroke="#f8fafc" strokeWidth="1.2" />
    <path d="M21 3 V9 M18 6 H24" stroke="#f8fafc" strokeWidth="1.2" />
    <path d="M4.5 4.5 L11.5 11.5 M11.5 4.5 L4.5 11.5" stroke="#ef4444" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="17.5" cy="16.5" r="4.2" fill="#86efac" stroke="#166534" strokeWidth="0.9" />
  </svg>
);

/* ── Edit Elevations (4x3 mini grid) ─────────────────────── */

export const C3DElevQuickEditIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 12.5 Q9.5 11.5 12.5 4.5" stroke="#93c5fd" strokeWidth="1.2" strokeDasharray="1.8 1.2" />
    <path d="M5 2 L3.5 6.5 H6 L4.5 10.5" stroke="#facc15" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const C3DElevByRefIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 12.5 H11 V4" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M8.5 3.5 V10" stroke="#93c5fd" strokeWidth="1" />
    <path d="M11 2 V5 M9.5 3.5 H12.5" stroke="#f8fafc" strokeWidth="0.85" />
  </svg>
);

export const C3DElevGradeSlopeIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="2.5,12 12.5,12 12.5,4.5" fill="#60a5fa" fillOpacity="0.6" stroke="#93c5fd" strokeWidth="0.9" />
    <path d="M12.5 2 V5 M11 3.5 H14" stroke="#f8fafc" strokeWidth="0.85" />
  </svg>
);

export const C3DElevHighLowIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 12 Q8 11.5 11.5 4" stroke="#cbd5e1" strokeWidth="1.2" />
    <path d="M4.5 13 Q10 12.5 13.5 5" stroke="#93c5fd" strokeWidth="1.2" />
  </svg>
);

export const C3DElevRaiseLowerIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="3,11.5 6.5,6.5 10,11.5" fill="#4ade80" stroke="#166534" strokeWidth="0.6" />
    <path d="M11.5 3 V9 M9.5 5.5 H13.5" stroke="#f8fafc" strokeWidth="0.9" />
    <path d="M2 13 H14" stroke="#cbd5e1" strokeWidth="1" />
  </svg>
);

export const C3DElevRaiseLowerRefIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 13 L12.5 4" stroke="#cbd5e1" strokeWidth="1.1" />
    <path d="M6 2.5 L6 7.5 M4 5 L8 5" stroke="#93c5fd" strokeWidth="1" />
    <path d="M11 8.5 L11 13.5 M9 11 L13 11" stroke="#f8fafc" strokeWidth="0.9" />
  </svg>
);

export const C3DElevFromSurfaceIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 3 L12.5 12" stroke="#93c5fd" strokeWidth="1.15" />
    <path d="M6 12 L13 5" stroke="#cbd5e1" strokeWidth="1.1" />
    <circle cx="8" cy="8" r="1.3" fill="#38bdf8" />
  </svg>
);

export const C3DElevAdjacentRefIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 8.5 Q7.5 11.5 13.5 5.5" stroke="#93c5fd" strokeWidth="1.2" />
    <path d="M3 4.5 L8 8.5 L12.5 12" stroke="#e2e8f0" strokeWidth="1.05" strokeDasharray="1.8 1.2" />
  </svg>
);

export const C3DElevGradeExtRefIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2.5 3.5 L12.5 12.5" stroke="#93c5fd" strokeWidth="1.2" strokeDasharray="2 1.2" />
    <circle cx="4" cy="5" r="1.2" fill="#e2e8f0" />
    <circle cx="11" cy="11.5" r="1.2" fill="#38bdf8" />
  </svg>
);

export const C3DElevSetRefIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 12.5 Q8 11.5 10.5 4.5" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M6 2.5 L6 9.5 M3.5 6.5 L8.5 6.5" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M12.5 4 V12" stroke="#cbd5e1" strokeWidth="1.1" />
  </svg>
);

export const C3DElevPointsIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="8,4 13,7.5 11.2,13 4.8,13 3,7.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
    <path d="M8 4 L8 13 M3 7.5 L13 7.5" stroke="#475569" strokeWidth="0.6" />
    <path d="M11 2 V5 M9.5 3.5 H12.5" stroke="#f8fafc" strokeWidth="0.9" />
  </svg>
);

export const C3DElevTerrainIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="2,13 5.5,7 9,10 12,5 14,13" fill="#64748b" stroke="#cbd5e1" strokeWidth="0.8" />
    <path d="M3 12 L7.5 9 L12.5 7.5" stroke="#facc15" strokeWidth="1" />
  </svg>
);

/* ── Modify Panel (Trailing icon-only column) ────────────── */

export const C3DModEraseIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M3 12.5 L10 5.5 L12.5 8 L5.5 15 H3 Z" fill="#fef08a" stroke="#713f12" strokeWidth="0.75" />
    <path d="M9.5 5 L11.5 3 L14 5.5 L12 7.5 Z" fill="#f87171" stroke="#7f1d1d" strokeWidth="0.75" />
  </svg>
);

export const C3DModExplodeIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="8,2 13,5 13,11 8,14 3,11 3,5" fill="#1e3a8a" fillOpacity="0.45" stroke="#93c5fd" strokeWidth="1.05" />
    <path d="M8 2 V8 M3 5 L8 8 L13 5 M8 8 V14" stroke="#93c5fd" strokeWidth="0.9" />
  </svg>
);

export const C3DModOffsetIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M13 4 H7 A4 4 0 0 0 7 12 H13" stroke="#93c5fd" strokeWidth="1.25" strokeLinecap="round" />
    <path d="M13 6.2 H7.2 A1.8 1.8 0 0 0 7.2 9.8 H13" stroke="#e2e8f0" strokeWidth="1.15" strokeLinecap="round" />
  </svg>
);
