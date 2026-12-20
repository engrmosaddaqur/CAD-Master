/**
 * High-contrast Civil 3D 2027 Annotate Ribbon SVG icons matching the reference screenshot.
 */
import React from 'react';

interface IconProps {
  size?: number;
}

export const C3DAnnAddLabelsIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 13 L13 5 H19.5 V11.5 L11.5 19.5 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="1" strokeLinejoin="round" />
    <circle cx="16.2" cy="8.2" r="1.4" fill="#334155" />
    <path d="M4 17.5 H11" stroke="#38bdf8" strokeWidth="1.2" opacity="0.6" />
  </svg>
);

export const C3DAnnAddTablesIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="4" y="4" width="16" height="16" rx="1" fill="#334155" stroke="#cbd5e1" strokeWidth="1" />
    <path d="M4 8.5 H20 M4 12.5 H20 M4 16.5 H20 M9.5 8.5 V20 M14.8 8.5 V20" stroke="#cbd5e1" strokeWidth="0.9" />
  </svg>
);

export const C3DAnnMTextIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" fill="none">
    <text x="13" y="21" textAnchor="middle" fontSize="22" fontWeight="600" fill="#e2e8f0" fontFamily="sans-serif">A</text>
  </svg>
);

export const C3DAnnDimensionIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 4 V16 M19 4 V16" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M5 10 H19" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M5 10 L8 8.4 V11.6 Z M19 10 L16 8.4 V11.6 Z" fill="#e2e8f0" />
    <path d="M12 12 L13 15.2 L16.2 14 L13.8 16.5 L16 19.5 L12.8 18 L12 21 L11.2 18 L8 19.5 L10.2 16.5 L7.8 14 L11 15.2 Z" fill="#facc15" stroke="#92400e" strokeWidth="0.5" />
  </svg>
);

export const C3DAnnCenterMarkIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="7" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M12 2.5 V21.5 M2.5 12 H21.5" stroke="#e2e8f0" strokeWidth="1.1" strokeDasharray="3.5 1.8 1.4 1.8" />
  </svg>
);

export const C3DAnnCenterlineIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4 7 H20 M4 17 H20" stroke="#93c5fd" strokeWidth="1.1" />
    <path d="M2.5 12 H21.5" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="4 1.8 1.4 1.8" />
  </svg>
);

export const C3DAnnMultileaderIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4 19 L11 9 H15" stroke="#e2e8f0" strokeWidth="1.3" strokeLinejoin="round" />
    <circle cx="17.5" cy="9" r="3.4" stroke="#e2e8f0" strokeWidth="1.2" />
  </svg>
);

export const C3DAnnWipeoutIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="4" y="4" width="16" height="16" fill="#0f172a" stroke="#475569" strokeWidth="0.9" />
    <path d="M4 8 L8 4 M4 12 L12 4 M4 16 L16 4 M4 20 L20 4 M8 20 L20 8 M12 20 L20 12" stroke="#60a5fa" strokeWidth="1.1" />
    <path d="M6 12 H12 V6 H19 V18 H6 Z" fill="#93c5fd" stroke="#e0f2fe" strokeWidth="1" />
  </svg>
);

export const C3DAnnRevCloudIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path
      d="M7 18 A3.2 3.2 0 0 1 6 11.8 A3.8 3.8 0 0 1 11.5 7 A3.6 3.6 0 0 1 17.8 9.2 A3.2 3.2 0 0 1 19.5 15 A3.2 3.2 0 0 1 15.8 18.8 A3.5 3.5 0 0 1 10.2 19 A3 3 0 0 1 7 18 Z"
      fill="#334155"
      stroke="#e2e8f0"
      strokeWidth="1.15"
    />
  </svg>
);

export const C3DAnnAddScaleIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M11 4 L15.5 19 L11 16 L6.5 19 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
    <path d="M16.5 4.5 V11.5 M13 8 H20" stroke="#4ade80" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const C3DAnnOverrideGlyphIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M4.5 12.5 L12.5 4.5 H19 V11 L11 19 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="1" strokeLinejoin="round" />
    <circle cx="15.8" cy="7.8" r="1.3" fill="#334155" />
    <circle cx="17" cy="16.5" r="4.5" fill="#0284c7" stroke="#e0f2fe" strokeWidth="0.9" />
    <path d="M17 15.8 V18.8 M17 14 V14.7" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
