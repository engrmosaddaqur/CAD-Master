/**
 * High-contrast Civil 3D 2027 Insert Ribbon SVG icons matching the reference screenshot.
 */
import React from 'react';

interface IconProps {
  size?: number;
}

export const C3DInsImportIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M6 3 H14.5 L19 7.5 V21 H6 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="1" strokeLinejoin="round" />
    <path d="M14.5 3 V7.5 H19" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
    <path d="M2 10.5 H8 V8 L12.5 12 L8 16 V13.5 H2 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.8" strokeLinejoin="round" />
  </svg>
);

export const C3DInsLandDesktopIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="2" width="12" height="12" rx="1.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.9" />
    <rect x="2" y="2" width="6" height="6" fill="#be185d" />
    <text x="5" y="7.1" textAnchor="middle" fontSize="5.2" fontWeight="bold" fill="#fff">C</text>
    <path d="M4 11 H12 M9 6 H12" stroke="#475569" strokeWidth="1" />
  </svg>
);

export const C3DInsLandXmlIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M5 4 L2 8 L5 12 M11 4 L14 8 L11 12" stroke="#93c5fd" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M9 3.5 L7 12.5" stroke="#e2e8f0" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const C3DInsPointsFileIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M1 8 H5.5" stroke="#38bdf8" strokeWidth="1.4" />
    <path d="M4.5 6 L7 8 L4.5 10 Z" fill="#38bdf8" />
    <circle cx="11" cy="8" r="2.6" stroke="#e2e8f0" strokeWidth="1.1" />
    <path d="M11 3.5 V12.5 M6.5 8 H15" stroke="#e2e8f0" strokeWidth="0.9" />
  </svg>
);

export const C3DInsStormSewersIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="5.5" fill="#475569" stroke="#cbd5e1" strokeWidth="1" />
    <path d="M3.2 9.5 Q8 6 12.8 9.5 A5.4 5.4 0 0 1 3.2 9.5 Z" fill="#38bdf8" />
    <path d="M6 5 H10" stroke="#e2e8f0" strokeWidth="1" />
  </svg>
);

export const C3DInsSurveyDataIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="2,3 14,3 9.5,8.5 9.5,13 6.5,12 6.5,8.5" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
    <path d="M2 12 H7" stroke="#38bdf8" strokeWidth="1.5" />
    <path d="M6 10.5 L8.5 12 L6 13.5 Z" fill="#38bdf8" />
  </svg>
);

export const C3DInsSubassembliesIcon: React.FC<IconProps> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="6" y="2.5" width="8" height="11" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
    <path d="M1 8 H5" stroke="#38bdf8" strokeWidth="1.4" />
    <path d="M4 6.2 L6.5 8 L4 9.8 Z" fill="#38bdf8" />
    <path d="M8 6 H12 M8 9 H12 M8 11.5 H11" stroke="#475569" strokeWidth="0.9" />
  </svg>
);

export const C3DInsInfraWorksIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" fill="none">
    <rect x="4" y="3" width="16" height="17" rx="1.8" fill="#be185d" stroke="#f9a8d4" strokeWidth="0.9" />
    <path d="M10 7.5 H14 V15.5 H10 Z" fill="#fff" />
    <path d="M8.5 7.5 H15.5 M8.5 15.5 H15.5" stroke="#fff" strokeWidth="1.4" />
    <path d="M12 16 H17 L18.5 18 H23 V23 H12 Z" fill="#facc15" stroke="#92400e" strokeWidth="0.8" />
  </svg>
);

export const C3DInsArcGisIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="9" fill="#0369a1" stroke="#bae6fd" strokeWidth="1" />
    <ellipse cx="12" cy="12" rx="4.5" ry="9" stroke="#bae6fd" strokeWidth="0.9" />
    <path d="M3.5 9.5 H20.5 M3.5 14.5 H20.5 M5.5 6.5 Q12 9 18.5 6.5" stroke="#bae6fd" strokeWidth="0.8" />
  </svg>
);

export const C3DInsDataSourceIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="10.5" cy="11.5" r="8" fill="#0284c7" stroke="#bae6fd" strokeWidth="0.9" />
    <ellipse cx="10.5" cy="11.5" rx="3.8" ry="8" stroke="#bae6fd" strokeWidth="0.8" />
    <path d="M3 11.5 H18" stroke="#bae6fd" strokeWidth="0.8" />
    <ellipse cx="17.5" cy="13.5" rx="4.2" ry="1.8" fill="#e2e8f0" stroke="#334155" strokeWidth="0.7" />
    <path d="M13.3 13.5 V19.5 A4.2 1.8 0 0 0 21.7 19.5 V13.5" fill="#94a3b8" stroke="#334155" strokeWidth="0.7" />
    <path d="M13.3 16.5 A4.2 1.8 0 0 0 21.7 16.5" fill="none" stroke="#334155" strokeWidth="0.7" />
  </svg>
);

export const C3DInsPointCloudIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="8" cy="11" r="1.4" fill="#e2e8f0" />
    <circle cx="11.5" cy="9" r="1.4" fill="#cbd5e1" />
    <circle cx="15" cy="11" r="1.4" fill="#e2e8f0" />
    <circle cx="7" cy="15" r="1.4" fill="#94a3b8" />
    <circle cx="10.5" cy="14" r="1.5" fill="#f8fafc" />
    <circle cx="14" cy="15" r="1.4" fill="#cbd5e1" />
    <circle cx="9.5" cy="18" r="1.4" fill="#cbd5e1" />
    <circle cx="13" cy="18" r="1.4" fill="#94a3b8" />
    <path d="M16.5 4.5 V12 A2.5 2.5 0 0 1 11.5 12 V6 A1.5 1.5 0 0 1 14.5 6 V11" stroke="#38bdf8" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

export const C3DInsFieldIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="3" y="4" width="18" height="16" rx="1.2" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
    <rect x="3" y="4" width="18" height="4" fill="#0284c7" />
    <text x="15.5" y="16.5" textAnchor="middle" fontSize="9.5" fontWeight="bold" fill="#0f172a">A</text>
    <rect x="5" y="10.5" width="6" height="2" fill="#64748b" />
    <rect x="5" y="14" width="5" height="2" fill="#94a3b8" />
  </svg>
);

export const C3DInsDataLinkIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="5" y="5" width="15" height="14" rx="1" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
    <path d="M5 9.5 H20 M5 14 H20 M10.5 9.5 V19 M15.2 9.5 V19" stroke="#64748b" strokeWidth="0.9" />
    <rect x="2.5" y="10" width="6" height="9" rx="3" fill="none" stroke="#f97316" strokeWidth="1.9" />
  </svg>
);

export const C3DInsLocationIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="9" fill="#7dd3fc" stroke="#0284c7" strokeWidth="1" />
    <path d="M7 9 Q10 6 14 8 Q16 11 12 13 Q9 15 11 18 Q7 16 7 12 Z" fill="#0369a1" fillOpacity="0.65" />
    <path d="M16 12 Q19 13 18.5 16.5 Q16 17 15 14.5 Z" fill="#0369a1" fillOpacity="0.65" />
  </svg>
);

export const C3DInsConnInsertIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4 9 H16 A4 4 0 0 1 16 17 H4 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
    <ellipse cx="4" cy="13" rx="2" ry="4" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
    <path d="M11 13 H18 V10.5 L22 13.5 L18 16.5 V14 H11 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.7" />
  </svg>
);

export const C3DInsConnEditIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4 9 H15 A4 4 0 0 1 15 17 H4 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
    <ellipse cx="4" cy="13" rx="2" ry="4" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
    <path d="M13 18.5 L19 12.5 L21.2 14.7 L15.2 20.7 L12.3 21.4 Z" fill="#facc15" stroke="#78350f" strokeWidth="0.7" />
  </svg>
);
