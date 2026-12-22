import React from 'react';

interface FileIconProps {
  size?: number;
  className?: string;
}

/**
 * Shared modern digital CAD MASTER file emblem.
 * Uses the exact same hexagonal isometric prism identity as the CAD MASTER app icon
 * so every file format (.cmd, .dwg, .dxf, .dwt, .xml, .svg, .pdf, .csv) feels unified.
 */
const FileShell: React.FC<{
  size: number;
  className?: string;
  accent: string;
  accentAlt: string;
  badgeText: string;
}> = ({ size, className = '', accent, accentAlt, badgeText }) => {
  const gradId = `cm_fg_${badgeText}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="4" x2="17" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={accent} />
          <stop offset="100%" stopColor={accentAlt} />
        </linearGradient>
      </defs>

      {/* Modern digital obsidian sheet with chamfered top-right fold */}
      <path
        d="M5 2H14.2L19.5 7.3V20.2C19.5 21.19 18.69 22 17.7 22H5.3C4.31 22 3.5 21.19 3.5 20.2V3.8C3.5 2.81 4.17 2 5 2Z"
        fill="#0B111A"
        stroke={`url(#${gradId})`}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Corner digital fold */}
      <path
        d="M14 2V7.5H19.5"
        fill={accent}
        fillOpacity="0.22"
        stroke={accent}
        strokeWidth="1.05"
        strokeLinejoin="round"
      />

      {/* Unified CAD MASTER digital hexagonal prism emblem */}
      <polygon
        points="11.5,5.4 15.8,7.85 15.8,12.75 11.5,15.2 7.2,12.75 7.2,7.85"
        fill={accent}
        fillOpacity="0.14"
        stroke={`url(#${gradId})`}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 5.4V15.2M7.2 7.85L15.8 12.75M15.8 7.85L7.2 12.75"
        stroke={accentAlt}
        strokeOpacity="0.45"
        strokeWidth="0.65"
      />
      <path
        d="M9.1 9.15L11.5 7.75L13.9 9.15M7.2 10.3L11.5 12.75L15.8 10.3"
        stroke={`url(#${gradId})`}
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11.5" cy="10.3" r="0.95" fill="#FFFFFF" />

      {/* Color-coded digital extension strip */}
      <rect x="4.8" y="15.8" width="13.4" height="4.8" rx="1.25" fill={`url(#${gradId})`} />
      <text
        x="11.5"
        y="19.35"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="4.45"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
        letterSpacing="0.35"
      >
        {badgeText}
      </text>
    </svg>
  );
};

/** CAD MASTER Native Drawing (.cmd) — Unified digital teal/cyan emblem */
export const CmdFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#14B8A6" accentAlt="#38BDF8" badgeText="CMD" />
);

/** Default CAD Drawing (.dwg) — Unified digital indigo/cyan emblem */
export const DwgFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#38BDF8" accentAlt="#6366F1" badgeText="DWG" />
);

/** Vector Exchange File (.dxf) — Unified digital amber/orange emblem */
export const DxfFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#F59E0B" accentAlt="#EA580C" badgeText="DXF" />
);

/** Terrain & Alignment LandXML (.xml) — Unified digital emerald/teal emblem */
export const LandXmlFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#10B981" accentAlt="#0D9488" badgeText="XML" />
);

/** Scalable Vector Sheet (.svg) — Unified digital violet/fuchsia emblem */
export const SvgFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#8B5CF6" accentAlt="#EC4899" badgeText="SVG" />
);

/** Plotted Engineering Sheet (.pdf) — Unified digital rose/red emblem */
export const PdfFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#F43F5E" accentAlt="#DC2626" badgeText="PDF" />
);

/** Drawing Template (.dwt) — Unified digital sky/blue emblem */
export const DwtFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#38BDF8" accentAlt="#0284C7" badgeText="DWT" />
);

/** Survey Points / Schedule (.csv) — Unified digital cyan/teal emblem */
export const CsvFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#22D3EE" accentAlt="#0D9488" badgeText="CSV" />
);

/**
 * Automatically returns the matching unified modern digital CAD MASTER file icon for a filename.
 */
export function resolveFileIcon(filename: string, size = 18): React.ReactNode {
  const lower = filename.trim().toLowerCase();
  if (lower.endsWith('.cmd') || lower.endsWith('.cadmaster')) return <CmdFileIcon size={size} />;
  if (lower.endsWith('.dwg')) return <DwgFileIcon size={size} />;
  if (lower.endsWith('.dxf')) return <DxfFileIcon size={size} />;
  if (lower.endsWith('.dwt') || lower.endsWith('.dws')) return <DwtFileIcon size={size} />;
  if (lower.endsWith('.xml')) return <LandXmlFileIcon size={size} />;
  if (lower.endsWith('.svg')) return <SvgFileIcon size={size} />;
  if (lower.endsWith('.pdf')) return <PdfFileIcon size={size} />;
  if (lower.endsWith('.csv')) return <CsvFileIcon size={size} />;
  return <DwgFileIcon size={size} />;
}
