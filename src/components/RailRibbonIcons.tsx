/**
 * High-contrast 24x24 vector icons matching the Civil 3D 2027 Rail Ribbon layout.
 * Designed to stay crisp in both dark and light ribbon themes.
 */
import React from 'react';

interface IconProps {
  size?: number;
}

const Starburst: React.FC<{ cx?: number; cy?: number; r?: number }> = ({
  cx = 18.5,
  cy = 6.5,
  r = 4.2,
}) => (
  <path
    d={`M${cx} ${cy - r} L${cx + r * 0.28} ${cy - r * 0.35} L${cx + r * 0.85} ${cy - r * 0.65} L${cx + r * 0.45} ${cy - r * 0.08} L${cx + r} ${cy + r * 0.1} L${cx + r * 0.4} ${cy + r * 0.32} L${cx + r * 0.62} ${cy + r * 0.88} L${cx + r * 0.08} ${cy + r * 0.48} L${cx - r * 0.35} ${cy + r * 0.92} L${cx - r * 0.25} ${cy + r * 0.32} L${cx - r * 0.9} ${cy + r * 0.22} L${cx - r * 0.38} ${cy - r * 0.15} L${cx - r * 0.68} ${cy - r * 0.72} L${cx - r * 0.12} ${cy - r * 0.38} Z`}
    fill="#facc15"
    stroke="#92400e"
    strokeWidth="0.6"
    strokeLinejoin="round"
  />
);

const PencilOverlay: React.FC<{ x?: number; y?: number }> = ({ x = 13.5, y = 13.5 }) => (
  <g transform={`translate(${x - 6}, ${y - 6})`}>
    <path d="M2 10.5 L8.8 3.7 L11.1 6 L4.3 12.8 L1.4 13.4 Z" fill="#facc15" stroke="#78350f" strokeWidth="0.7" strokeLinejoin="round" />
    <path d="M8.8 3.7 L10.2 2.3 L12.5 4.6 L11.1 6 Z" fill="#f9a8d4" stroke="#831843" strokeWidth="0.6" />
    <path d="M1.4 13.4 L2 10.5 L4.3 12.8 Z" fill="#fde68a" stroke="#78350f" strokeWidth="0.5" />
  </g>
);

const ExportSheet: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <g>
    <path d="M4 3 H13.5 L18 7.5 V20 H4 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="1" strokeLinejoin="round" />
    <path d="M13.5 3 V7.5 H18" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" />
    {children}
    <path d="M12.5 14 H18.5 V11.5 L22.5 15.5 L18.5 19.5 V17 H12.5 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="0.8" strokeLinejoin="round" />
  </g>
);

const BankedSlab: React.FC = () => (
  <g>
    <path d="M3 10.5 Q10.5 6 19 8.2 L19 15 Q11 13.2 3 16.8 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M3 10.5 L8 13.8 L8 19 L3 16.8 Z" fill="#94a3b8" stroke="#475569" strokeWidth="0.8" />
    <path d="M5.5 9.4 L10.5 13.1" stroke="#b45309" strokeWidth="1.2" />
    <path d="M8.8 8.2 L13.4 12.2" stroke="#b45309" strokeWidth="1.2" />
    <path d="M12.4 7.6 L16.2 11.7" stroke="#b45309" strokeWidth="1.2" />
    <path d="M3 10.5 Q10.5 6 19 8.2" fill="none" stroke="#92400e" strokeWidth="1" />
  </g>
);

export const RailAlignCreationIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 4 Q10.5 12 6.5 21" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M11 4 Q16.5 12 12.5 21" stroke="#d97706" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M4.2 6.5 H12 M5.5 10 H13.2 M6.2 13.5 H14 M5.8 17 H13.5 M4.8 20 H12.5" stroke="#cbd5e1" strokeWidth="1.3" strokeLinecap="round" />
    <Starburst cx={17.5} cy={7} r={4.5} />
  </svg>
);

export const RailFromObjectsIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3.5 5.5 H9.5 V10.5" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 1.2" />
    <rect x="2.5" y="4.5" width="2.2" height="2.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.6" />
    <rect x="8.5" y="4.5" width="2.2" height="2.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.6" />
    <path d="M4 17.5 H11" stroke="#38bdf8" strokeWidth="1.5" />
    <path d="M11 17.5 Q18.5 17.5 18.5 11.5 Q18.5 6 12.5 6" stroke="#38bdf8" strokeWidth="1.5" fill="none" />
    <path d="M7.5 12 V15 L10.5 13.5 Z" fill="#f8fafc" />
    <path d="M3 13.5 H8" stroke="#f8fafc" strokeWidth="1.3" />
    <rect x="10.2" y="15.8" width="2.2" height="3.2" fill="#f8fafc" stroke="#334155" strokeWidth="0.6" />
    <rect x="15.8" y="8.2" width="3.2" height="2" fill="#f8fafc" stroke="#334155" strokeWidth="0.6" />
  </svg>
);

export const RailRegressionIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 7 H14 A4.2 4.2 0 0 1 14 15.4 H7" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 1.5" />
    <path d="M4.5 7 H13.8 A3.8 3.8 0 0 1 13.8 14.6 H8" stroke="#38bdf8" strokeWidth="1.4" />
    <rect x="13" y="15.2" width="6.5" height="1.5" fill="#ef4444" />
    <rect x="13" y="16.7" width="6.5" height="1.5" fill="#facc15" />
    <rect x="13" y="18.2" width="6.5" height="1.5" fill="#22c55e" />
    <rect x="13" y="19.7" width="6.5" height="1.5" fill="#3b82f6" />
  </svg>
);

export const RailLinesCreateIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 20 Q5 10 15 5" stroke="#60a5fa" strokeWidth="1.4" />
    <path d="M7.5 21 Q9.5 12 18.5 7.5" stroke="#93c5fd" strokeWidth="1.4" />
    <path d="M2.5 17.5 L8.5 20 M4.5 13 L10.5 16 M8 9 L14 12.5 M12.2 6 L17.2 9.5" stroke="#94a3b8" strokeWidth="1.1" />
    <Starburst cx={17.5} cy={14.5} r={4.2} />
  </svg>
);

export const RailLinesEditIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 20 Q5 10 15 5" stroke="#60a5fa" strokeWidth="1.4" />
    <path d="M7.5 21 Q9.5 12 18.5 7.5" stroke="#93c5fd" strokeWidth="1.4" />
    <path d="M2.5 17.5 L8.5 20 M4.5 13 L10.5 16 M8 9 L14 12.5" stroke="#94a3b8" strokeWidth="1.1" />
    <PencilOverlay x={16} y={14} />
  </svg>
);

export const RailLinesExportIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <ExportSheet>
      <path d="M6 17 Q7.5 11.5 13 8.5" stroke="#3b82f6" strokeWidth="1.2" />
      <path d="M8.5 18 Q10 13 15 10.5" stroke="#60a5fa" strokeWidth="1.2" />
    </ExportSheet>
  </svg>
);

export const PlatformCreateIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 19 Q5.5 9.5 16 5" stroke="#e2e8f0" strokeWidth="3.2" strokeDasharray="3.8 1.8" />
    <path d="M7.5 20.5 Q10 11.5 19.5 7.5" stroke="#60a5fa" strokeWidth="1.3" />
    <Starburst cx={16.5} cy={14.5} r={4.2} />
  </svg>
);

export const PlatformEditIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 19 Q5.5 9.5 16 5" stroke="#e2e8f0" strokeWidth="3.2" strokeDasharray="3.8 1.8" />
    <path d="M7.5 20.5 Q10 11.5 19.5 7.5" stroke="#60a5fa" strokeWidth="1.3" />
    <PencilOverlay x={16} y={14} />
  </svg>
);

export const PlatformExportIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <ExportSheet>
      <path d="M6 17 Q7.5 11.5 13.5 8.5" stroke="#475569" strokeWidth="2.4" strokeDasharray="2.5 1.5" />
      <path d="M9 18 Q10.5 13 15.5 10.5" stroke="#3b82f6" strokeWidth="1.1" />
    </ExportSheet>
  </svg>
);

export const CantCalculateIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <BankedSlab />
    <PencilOverlay x={16.5} y={15} />
  </svg>
);

export const CantTabularIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <BankedSlab />
    <rect x="11" y="12" width="10" height="8.5" rx="0.8" fill="#e2e8f0" stroke="#334155" strokeWidth="0.9" />
    <rect x="11" y="12" width="10" height="2.4" fill="#64748b" />
    <path d="M11 16.5 H21 M14.8 14.4 V20.5 M18 14.4 V20.5" stroke="#475569" strokeWidth="0.7" />
  </svg>
);

export const CantViewIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 8 V3 H8 M16 3 H21 V8 M21 16 V21 H16 M8 21 H3 V16" stroke="#cbd5e1" strokeWidth="1.2" />
    <g transform="translate(2, 2.5) scale(0.82)">
      <BankedSlab />
    </g>
    <Starburst cx={17.5} cy={7.5} r={4.2} />
  </svg>
);

export const TurnoutCreateIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M6 3 V21 M3 7 H19" stroke="#e2e8f0" strokeWidth="1.4" />
    <path d="M6 20 Q7 11 18 7.5" stroke="#38bdf8" strokeWidth="1.6" />
    <path d="M4.5 14 H7.5 M11 8.5 L12.5 11.2 M14.5 7.2 L15.5 9.8" stroke="#93c5fd" strokeWidth="1" />
    <Starburst cx={16} cy={16} r={4.2} />
  </svg>
);

export const CrossoverCreateIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M6 3 V21 M3 7 H21" stroke="#e2e8f0" strokeWidth="1.2" />
    <path d="M3 16.5 H21" stroke="#94a3b8" strokeWidth="1.2" />
    <path d="M6 16.5 Q12 16 14 11.5 Q16 7.5 21 7" stroke="#38bdf8" strokeWidth="1.7" />
    <Starburst cx={16} cy={16.5} r={4.2} />
  </svg>
);

export const DivertedProfileIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 5 L12 16 L21 7 V20 H3 Z" fill="#94a3b8" fillOpacity="0.45" stroke="#cbd5e1" strokeWidth="0.9" />
    <path d="M3 5 L12 16 L21 7" stroke="#38bdf8" strokeWidth="1.6" strokeLinejoin="round" />
    <rect x="10.8" y="14.5" width="2.5" height="2.5" fill="#e2e8f0" stroke="#0f172a" strokeWidth="0.6" />
    <Starburst cx={16.5} cy={7} r={4.2} />
  </svg>
);

export const TurnoutInProfileIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M3 8 V3 H8 M16 3 H21 V8 M21 16 V21 H16 M8 21 H3 V16" stroke="#cbd5e1" strokeWidth="1.1" />
    <path d="M5 7 L11 13 L17 7 V15 H5 Z" fill="#94a3b8" fillOpacity="0.4" stroke="#cbd5e1" strokeWidth="0.8" />
    <path d="M11 19 Q12 14.5 19.5 12.5" stroke="#38bdf8" strokeWidth="1.5" />
    <path d="M9.5 12.5 H18.5" stroke="#e2e8f0" strokeWidth="1.1" />
  </svg>
);

export const TurnoutCatalogIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 3 V20 M3 7 H19" stroke="#e2e8f0" strokeWidth="1.3" />
    <path d="M5 18 Q6 10 17 7" stroke="#38bdf8" strokeWidth="1.5" />
    <rect x="11" y="11" width="9" height="10" rx="1" fill="#0284c7" stroke="#e0f2fe" strokeWidth="0.8" />
    <path d="M13 13.5 H18 M13 16 H17 M13 18.5 H18" stroke="#bae6fd" strokeWidth="1" />
  </svg>
);

export const RailSubassembliesIcon: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect x="6" y="3" width="12" height="18" rx="0.8" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
    <rect x="8.2" y="5.5" width="3" height="2.4" fill="#64748b" />
    <rect x="12.8" y="5.5" width="3" height="2.4" fill="#64748b" />
    <rect x="8.2" y="9.5" width="3" height="2.4" fill="#64748b" />
    <rect x="12.8" y="9.5" width="3" height="2.4" fill="#64748b" />
    <rect x="8.2" y="13.5" width="3" height="2.4" fill="#64748b" />
    <rect x="12.8" y="13.5" width="3" height="2.4" fill="#64748b" />
    <rect x="8.2" y="17.5" width="3" height="2.2" fill="#64748b" />
    <rect x="12.8" y="17.5" width="3" height="2.2" fill="#64748b" />
  </svg>
);
