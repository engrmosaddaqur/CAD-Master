/**
 * Crisp Civil 3D 2027 Home Ribbon SVG icons matching the reference screenshot.
 * High-contrast colors stay readable in both dark and light themes.
 */
import React from 'react';

interface IconProps {
  size?: number;
}

const TinyStar: React.FC<{ cx?: number; cy?: number; r?: number }> = ({
  cx = 12,
  cy = 4,
  r = 2.8,
}) => (
  <path
    d={`M${cx} ${cy - r} L${cx + r * 0.35} ${cy - r * 0.35} L${cx + r} ${cy} L${cx + r * 0.35} ${cy + r * 0.35} L${cx} ${cy + r} L${cx - r * 0.35} ${cy + r * 0.35} L${cx - r} ${cy} L${cx - r * 0.35} ${cy - r * 0.35} Z`}
    fill="#facc15"
    stroke="#92400e"
    strokeWidth="0.4"
  />
);

export const C3DToolspaceIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <path d="M5 7 L9 11 L21 23 L23 21 L11 9 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="1" />
    <path d="M4.5 5.5 Q3 8 5.5 10.5 L8.5 7.5 Q7 4.5 4.5 5.5 Z" fill="#e2e8f0" stroke="#334155" strokeWidth="1" />
    <path d="M18.5 6 L22 9.5 L10.5 21 L7 17.5 Z" fill="#94a3b8" stroke="#334155" strokeWidth="0.9" />
    <path d="M17.5 4.5 L23.5 10.5 L25 9 L19 3 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="0.9" />
    <path d="M6 19.5 L8.5 22 L6.5 24 L4 21.5 Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="0.8" />
    <circle cx="19" cy="19" r="3.5" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.9" />
  </svg>
);

export const C3DProjectExplorerIcon: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <rect x="4" y="4" width="20" height="20" rx="1.5" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
    <rect x="4" y="4" width="20" height="4.5" rx="1" fill="#64748b" />
    <circle cx="7" cy="6.2" r="0.9" fill="#f87171" />
    <circle cx="10" cy="6.2" r="0.9" fill="#facc15" />
    <circle cx="13" cy="6.2" r="0.9" fill="#4ade80" />
    <polygon points="14,10 20,13.2 14,16.5 8,13.2" fill="#38bdf8" stroke="#0f172a" strokeWidth="0.5" />
    <polygon points="8,13.2 14,16.5 14,22.2 8,19" fill="#f87171" stroke="#0f172a" strokeWidth="0.5" />
    <polygon points="20,13.2 14,16.5 14,22.2 20,19" fill="#4ade80" stroke="#0f172a" strokeWidth="0.5" />
  </svg>
);

export const C3DPointsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <circle cx="6" cy="9.5" r="3" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M6 5 V14 M1.5 9.5 H10.5" stroke="#e2e8f0" strokeWidth="1.1" />
    <TinyStar cx={11.5} cy={4} r={3.1} />
  </svg>
);

export const C3DSurfacesIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="2,12 7,5 12,11" fill="#94a3b8" fillOpacity="0.6" stroke="#e2e8f0" strokeWidth="1" />
    <path d="M7 5 L6 13 M2 12 L13 13" stroke="#cbd5e1" strokeWidth="0.9" />
    <TinyStar cx={11.8} cy={4.2} r={3} />
  </svg>
);

export const C3DTraverseIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 5 L7.5 12.5 L13.5 5" stroke="#38bdf8" strokeWidth="1.3" />
    <circle cx="2" cy="5" r="1.5" fill="#e2e8f0" />
    <circle cx="7.5" cy="12.5" r="1.5" fill="#e2e8f0" />
    <circle cx="13.5" cy="5" r="1.5" fill="#e2e8f0" />
    <TinyStar cx={12} cy={4} r={2.5} />
  </svg>
);

export const C3DParcelIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="4" width="10" height="9.5" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
    <path d="M2 9.5 H12 M7 4 V13.5" stroke="#334155" strokeWidth="0.9" />
    <TinyStar cx={12} cy={4} r={3} />
  </svg>
);

export const C3DFeatureLineIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 13 Q7.5 11.5 12.5 5" stroke="#4ade80" strokeWidth="1.6" />
    <path d="M4.5 9.2 H8.5 M6.5 7.2 V11.2" stroke="#e2e8f0" strokeWidth="1.1" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DGradingIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="1.5,12.5 6,7.5 13.5,10 13.5,13.5 1.5,13.5" fill="#38bdf8" fillOpacity="0.65" stroke="#cbd5e1" strokeWidth="0.9" />
    <path d="M3 10.5 L6.5 11.5 M6 8 L9.5 11.2" stroke="#e2e8f0" strokeWidth="0.8" />
    <TinyStar cx={11.8} cy={4.2} r={2.9} />
  </svg>
);

export const C3DAlignmentIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 13 Q4 6 12 4.5" stroke="#38bdf8" strokeWidth="1.6" />
    <path d="M1.5 10 H4.5 M6.5 6 L8.5 8" stroke="#e2e8f0" strokeWidth="1" />
    <TinyStar cx={12.2} cy={4.2} r={2.9} />
  </svg>
);

export const C3DProfileIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 6 L7 12 L13.5 6 V13.5 H2 Z" fill="#94a3b8" fillOpacity="0.55" stroke="#cbd5e1" strokeWidth="0.8" />
    <path d="M2 6 L7 12 L13.5 6" stroke="#f87171" strokeWidth="1.3" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DCorridorIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="3,13.5 6,5 10,5 13,13.5" fill="#64748b" stroke="#cbd5e1" strokeWidth="0.8" />
    <path d="M8 6.5 V12.5" stroke="#facc15" strokeWidth="1.1" strokeDasharray="1.8 1.2" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DIntersectionIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M6 2 V14 H10 V2 Z" fill="#64748b" />
    <path d="M2 6 H14 V10 H2 Z" fill="#64748b" />
    <path d="M8 2 V14 M2 8 H14" stroke="#facc15" strokeWidth="0.9" strokeDasharray="1.6 1.2" />
    <TinyStar cx={12} cy={4} r={2.9} />
  </svg>
);

export const C3DAssemblyIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M1.5 11.5 L6.5 9 H9.5 L14.5 11.5" stroke="#f87171" strokeWidth="1.4" />
    <path d="M8 4 V13.5" stroke="#e2e8f0" strokeWidth="1.1" />
    <circle cx="8" cy="9.2" r="1.4" fill="#38bdf8" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DPipeNetworkIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2.5" y="7.5" width="11" height="4" rx="1" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.7" />
    <rect x="2" y="5" width="3" height="8" rx="0.5" fill="#94a3b8" stroke="#334155" strokeWidth="0.7" />
    <TinyStar cx={12} cy={4} r={2.9} />
  </svg>
);

export const C3DPondIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <ellipse cx="8" cy="10.2" rx="5.8" ry="3.2" fill="#38bdf8" stroke="#e2e8f0" strokeWidth="0.9" />
    <ellipse cx="8" cy="10.2" rx="3" ry="1.4" fill="#bae6fd" />
    <TinyStar cx={12} cy={4} r={2.9} />
  </svg>
);

export const C3DUndergroundIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M2 8.5 H14 V13.5 H2 Z" fill="#1e3a8a" stroke="#93c5fd" strokeWidth="0.8" />
    <path d="M2 6.5 H14" stroke="#facc15" strokeWidth="1" strokeDasharray="2 1" />
    <circle cx="5.5" cy="11" r="1.3" fill="#38bdf8" />
    <circle cx="10.5" cy="11" r="1.3" fill="#38bdf8" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DChannelIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <polygon points="1.5,7.5 4.5,13 11.5,13 14.5,7.5 11.5,7.5 10,11.2 6,11.2 4.5,7.5" fill="#94a3b8" stroke="#475569" strokeWidth="0.7" />
    <polygon points="5,9.5 11,9.5 10,11.5 6,11.5" fill="#38bdf8" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DProfileViewIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="4" width="12" height="9.5" rx="0.6" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
    <path d="M2.5 10.5 L6.5 7 L10 9.5 L13.5 6" stroke="#38bdf8" strokeWidth="1.2" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DSampleLinesIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <path d="M8 2 V14" stroke="#38bdf8" strokeWidth="1.4" />
    <path d="M3 5 H13 M2.5 8 H13.5 M3.5 11 H12.5" stroke="#f97316" strokeWidth="1.2" />
  </svg>
);

export const C3DSectionViewsIcon: React.FC<IconProps> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none">
    <rect x="2" y="4.5" width="12" height="9" rx="0.6" fill="#1e293b" stroke="#94a3b8" strokeWidth="0.9" />
    <path d="M3 10.5 L6 8.2 H10 L13 10.5" stroke="#4ade80" strokeWidth="1.2" />
    <TinyStar cx={12} cy={4} r={2.8} />
  </svg>
);

export const C3DLayerPropsIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" fill="none">
    <polygon points="12,3 22,7.5 12,12 2,7.5" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />
    <polygon points="12,7.5 22,12 12,16.5 2,12" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
    <polygon points="12,12 22,16.5 12,21 2,16.5" fill="#94a3b8" stroke="#475569" strokeWidth="0.8" />
    <rect x="14" y="13" width="9" height="10" rx="0.9" fill="#e0f2fe" stroke="#0284c7" strokeWidth="0.9" />
    <path d="M16 16 H21 M16 18.5 H20 M16 21 H21" stroke="#0369a1" strokeWidth="0.9" />
  </svg>
);

export const C3DPasteClipboardIcon: React.FC<IconProps> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" fill="none">
    <rect x="4" y="5" width="14" height="18" rx="1.5" fill="#d97706" stroke="#78350f" strokeWidth="0.9" />
    <rect x="7.5" y="3" width="7" height="3.5" rx="0.8" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
    <rect x="10.5" y="10" width="11" height="13" rx="0.8" fill="#f8fafc" stroke="#475569" strokeWidth="0.9" />
    <path d="M13 13.5 H19 M13 16.5 H18.5 M13 19.5 H19" stroke="#64748b" strokeWidth="0.9" />
  </svg>
);
