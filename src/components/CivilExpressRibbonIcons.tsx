/**
 * High-contrast Civil 3D 2027 Express Tools Ribbon SVG icons matching the reference screenshot.
 */
import React from 'react';

interface IconProps {
  size?: number;
}

/* ── Blocks ──────────────────────────────────────────────── */

export const C3DExpExplodeAttrIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M5 13 L13 5 H21 V13 L13 21 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="1" strokeLinejoin="round" />
    <circle cx="17" cy="9" r="1.5" fill="#475569" />
    <rect x="8" y="8" width="12" height="12" rx="1" fill="#38bdf8" fillOpacity="0.28" stroke="#38bdf8" strokeWidth="1.2" />
    <path d="M11 6 V8 M17 6 V8 M11 20 V22 M17 20 V22 M6 11 H8 M6 17 H8 M20 11 H22 M20 17 H22" stroke="#93c5fd" strokeWidth="1" />
  </svg>
);

export const C3DExpReplaceBlockIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <rect x="3" y="4" width="11" height="10" rx="1" fill="none" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M16 7 H21 V12" stroke="#e2e8f0" strokeWidth="1.2" fill="none" />
    <path d="M16 7 L18.5 5 M16 7 L18.5 9" stroke="#e2e8f0" strokeWidth="1.1" />
    <rect x="11" y="13" width="13" height="10" rx="1" fill="#38bdf8" fillOpacity="0.35" stroke="#93c5fd" strokeWidth="1.1" />
    <circle cx="19" cy="19.5" r="3" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="0.9" />
  </svg>
);

export const C3DExpListPropsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="3" width="9" height="10" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
    <rect x="6" y="5" width="8" height="9" rx="0.8" fill="#f8fafc" stroke="#334155" strokeWidth="0.8" />
    <path d="M8 8 H12 M8 10.5 H12 M8 12.5 H11" stroke="#475569" strokeWidth="0.9" />
  </svg>
);

export const C3DExpImportAttrIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M5 7 L10 2 H14 V6 L9 11 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
    <circle cx="11.5" cy="4.5" r="1" fill="#334155" />
    <path d="M1.5 11.5 H7.5 M5.5 9 L8 11.5 L5.5 14" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const C3DExpExportAttrIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 7 L7 2 H11 V6 L6 11 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
    <circle cx="8.5" cy="4.5" r="1" fill="#334155" />
    <path d="M7.5 11.5 H14 M11.5 9 L14 11.5 L11.5 14" stroke="#38bdf8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ── Text ────────────────────────────────────────────────── */

export const C3DExpArcTextIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <text x="6.5" y="13.5" fontSize="9" fontWeight="700" fill="#e2e8f0" transform="rotate(-18 6.5 13.5)">A</text>
    <text x="12" y="10.8" fontSize="9" fontWeight="700" fill="#e2e8f0">B</text>
    <text x="17.8" y="12" fontSize="9" fontWeight="700" fill="#e2e8f0" transform="rotate(18 17.8 12)">C</text>
    <path d="M4 21 Q14 12.5 24 21" stroke="#e2e8f0" strokeWidth="1.3" fill="none" />
  </svg>
);

export const C3DExpModifyTextIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <text x="11" y="19" textAnchor="middle" fontSize="18" fontWeight="600" fill="#e2e8f0" fontFamily="sans-serif">A</text>
    <rect x="15" y="14" width="9" height="9" rx="0.8" fill="#38bdf8" fillOpacity="0.35" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M19.5 11.5 V14 M19.5 23 V25.5 M12.5 18.5 H15 M24 18.5 H26.5" stroke="#93c5fd" strokeWidth="0.9" />
  </svg>
);

export const C3DExpTxt2MtxtIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="1.5" y="2.5" width="7.5" height="9.5" rx="0.8" fill="#475569" stroke="#cbd5e1" strokeWidth="0.8" />
    <path d="M3 5 H7.5 M3 7.5 H7.5 M3 10 H6" stroke="#e2e8f0" strokeWidth="0.9" />
    <text x="8.5" y="13.5" fontSize="8.5" fontWeight="700" fill="#f8fafc">A</text>
  </svg>
);

export const C3DExpAutoNumberIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <text x="1" y="10.5" fontSize="6.5" fontWeight="700" fill="#e2e8f0">1</text>
    <path d="M5 8 H7 M6 7 L7 8 L6 9" stroke="#93c5fd" strokeWidth="0.8" />
    <text x="7.5" y="10.5" fontSize="6.5" fontWeight="700" fill="#e2e8f0">2</text>
    <path d="M11 8 H12.5" stroke="#93c5fd" strokeWidth="0.8" />
    <text x="12.2" y="10.5" fontSize="6.5" fontWeight="700" fill="#e2e8f0">3</text>
  </svg>
);

export const C3DExpEncloseIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="6" stroke="#e2e8f0" strokeWidth="1.2" />
    <text x="8" y="11" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#e2e8f0">A</text>
  </svg>
);

/* ── Modify ──────────────────────────────────────────────── */

export const C3DExpMoCoRoIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2.5" y="3" width="8.5" height="7" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="1.8 1.2" />
    <circle cx="2.5" cy="3" r="1.2" fill="#e2e8f0" />
    <circle cx="11" cy="3" r="1.2" fill="#e2e8f0" />
    <circle cx="2.5" cy="10" r="1.2" fill="#e2e8f0" />
    <polygon points="8.5,8 14,11 11.2,11.8 10,14.5" fill="#f8fafc" stroke="#1e293b" strokeWidth="0.5" />
    <path d="M12.8 2 L13.5 3.6 L15 4 L13.5 4.5 L12.8 6 L12.2 4.5 L10.8 4 L12.2 3.6 Z" fill="#facc15" />
  </svg>
);

export const C3DExpStretchMultiIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="2.5" width="5" height="4.5" stroke="#e2e8f0" strokeWidth="1.1" />
    <rect x="8.5" y="2.5" width="5.5" height="4.5" stroke="#93c5fd" strokeWidth="1.1" />
    <rect x="2" y="9" width="5" height="4.5" stroke="#93c5fd" strokeWidth="1.1" />
    <rect x="8.5" y="9" width="5.5" height="4.5" stroke="#e2e8f0" strokeWidth="1.1" />
  </svg>
);

/* ── Layout ──────────────────────────────────────────────── */

export const C3DExpAlignSpaceIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="2" width="12" height="12" rx="1" stroke="#e2e8f0" strokeWidth="1.1" />
    <rect x="4" y="4" width="5.5" height="5.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
    <path d="M5.5 11.5 H11.5" stroke="#93c5fd" strokeWidth="1.1" />
  </svg>
);

export const C3DExpSyncVportsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2.5" y="2.5" width="10" height="9" rx="0.8" stroke="#e2e8f0" strokeWidth="1.1" />
    <path d="M10.5 9.5 A2.8 2.8 0 1 1 8.5 13.8" stroke="#4ade80" strokeWidth="1.3" fill="none" />
    <polygon points="10.8,8 12.6,10.5 9.2,10.5" fill="#4ade80" />
  </svg>
);

export const C3DExpMergeLayoutIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="2" width="10" height="9.5" rx="0.8" stroke="#e2e8f0" strokeWidth="1" />
    <polygon points="7,13.5 14,13.5 7,6.5" fill="#93c5fd" fillOpacity="0.55" stroke="#e2e8f0" strokeWidth="0.8" />
    <path d="M9.5 4.5 H13.5 V8.5" stroke="#38bdf8" strokeWidth="1.1" />
  </svg>
);

/* ── Draw ────────────────────────────────────────────────── */

export const C3DExpBreaklineIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M2 14 H10.5 L12.5 7 L15.5 21 L17.5 14 H26" stroke="#e2e8f0" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);

export const C3DExpSuperHatchIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <rect x="5" y="5" width="18" height="18" rx="1" fill="#334155" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M5 11 L11 5 M5 17 L17 5 M5 23 L23 5 M11 23 L23 11 M17 23 L23 17" stroke="#93c5fd" strokeWidth="1.1" />
    <rect x="10" y="3.5" width="8" height="3.2" rx="0.7" fill="#e2e8f0" />
  </svg>
);

/* ── Dimension ───────────────────────────────────────────── */

export const C3DExpAnnotAttachIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <circle cx="13" cy="12" r="7.5" stroke="#e2e8f0" strokeWidth="1.3" />
    <text x="13" y="16" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#e2e8f0">A</text>
    <path d="M20 12.5 V20.5 A2.5 2.5 0 0 1 15 20.5 V14.5 A1.3 1.3 0 0 1 17.6 14.5 V19.5" stroke="#93c5fd" strokeWidth="1.3" strokeLinecap="round" fill="none" />
  </svg>
);

export const C3DExpResetTextIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 12 H14 M2 10 V14 M14 10 V14" stroke="#e2e8f0" strokeWidth="1" />
    <text x="8" y="9" textAnchor="middle" fontSize="7" fontWeight="700" fill="#e2e8f0">A</text>
    <path d="M11 3.5 A2.8 2.8 0 0 0 6.5 4" stroke="#38bdf8" strokeWidth="1.1" fill="none" />
    <path d="M6.5 2.5 L5.5 4.8 L8 4.8" stroke="#38bdf8" strokeWidth="1" fill="none" />
  </svg>
);

export const C3DExpImportStyleIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 11 H14 M2 9 V13 M14 9 V13" stroke="#e2e8f0" strokeWidth="1" />
    <path d="M2 4 H8 M6 2 L8.5 4 L6 6" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M8.5 8.5 L12.5 4.5" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const C3DExpExportStyleIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 11 H14 M2 9 V13 M14 9 V13" stroke="#e2e8f0" strokeWidth="1" />
    <path d="M7.5 4 H13.5 M11.5 2 L14 4 L11.5 6" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 8.5 L7 4.5" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

/* ── Tools ───────────────────────────────────────────────── */

export const C3DExpCmdAliasesIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <rect x="3" y="4" width="18" height="15" rx="1.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
    <path d="M6.5 9 L10 11.5 L6.5 14 M11 14 H16" stroke="#1e293b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M13 21 L22 12 L25.5 15.5 L16.5 24.5 H13 Z" fill="#fef08a" stroke="#713f12" strokeWidth="0.9" />
    <path d="M20.5 13.5 L22.5 11.5 L26 15 L24 17 Z" fill="#f87171" stroke="#7f1d1d" strokeWidth="0.8" />
  </svg>
);

export const C3DExpAttachXdataIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="5" y="2.5" width="9" height="11" rx="0.9" fill="#f8fafc" stroke="#475569" strokeWidth="0.8" />
    <path d="M7.5 6 H12 M7.5 8.5 H12 M7.5 11 H11" stroke="#475569" strokeWidth="0.9" />
    <path d="M4.5 5 V10 A1.8 1.8 0 0 1 1 10 V6" stroke="#93c5fd" strokeWidth="1.2" strokeLinecap="round" fill="none" />
  </svg>
);

export const C3DExpListXdataIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="5" y="3" width="9" height="10" rx="0.9" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
    <path d="M7.5 6 H12 M7.5 8.5 H12 M7.5 11 H11" stroke="#334155" strokeWidth="0.9" />
    <circle cx="3.5" cy="9.5" r="2.2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.7" />
  </svg>
);

export const C3DExpSysVarsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="2.5" width="12" height="10.5" rx="0.9" fill="#334155" stroke="#e2e8f0" strokeWidth="0.9" />
    <path d="M2 5.5 H14 M6 5.5 V13 M10 5.5 V13" stroke="#cbd5e1" strokeWidth="0.8" />
    <circle cx="4.5" cy="11.5" r="2" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.7" />
  </svg>
);

/* ── Web ─────────────────────────────────────────────────── */

export const C3DExpUrlOptionsIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <circle cx="12.5" cy="13" r="8.5" fill="#0ea5e9" fillOpacity="0.45" stroke="#bae6fd" strokeWidth="1.2" />
    <ellipse cx="12.5" cy="13" rx="4" ry="8.5" stroke="#bae6fd" strokeWidth="1" />
    <path d="M4.5 13 H20.5 M6 8.8 H19 M6 17.2 H19" stroke="#bae6fd" strokeWidth="1" />
    <rect x="15" y="13.5" width="10.5" height="9" rx="1" fill="#f8fafc" stroke="#334155" strokeWidth="0.9" />
    <path d="M17.5 16.5 H23 M17.5 19 H22" stroke="#475569" strokeWidth="1.1" />
    <circle cx="16.4" cy="16.5" r="0.6" fill="#0ea5e9" />
  </svg>
);
