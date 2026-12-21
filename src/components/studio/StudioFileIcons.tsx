import React from 'react';

interface FileIconProps {
  size?: number;
  className?: string;
}

/**
 * Original CAD MASTER geometric file badge frame with chamfered corner and colored band.
 */
const FileShell: React.FC<{
  size: number;
  className?: string;
  accent: string;
  bandBg: string;
  badgeText: string;
  children: React.ReactNode;
}> = ({ size, className = '', accent, bandBg, badgeText, children }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    {/* Chamfered CAD Sheet Body */}
    <path
      d="M5 2.5H14.5L19.5 7.5V20C19.5 20.8284 18.8284 21.5 18 21.5H5C4.17157 21.5 3.5 20.8284 3.5 20V4C3.5 3.17157 4.17157 2.5 5 2.5Z"
      fill="var(--cm-surface-solid)"
      stroke={accent}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Folded Corner */}
    <path
      d="M14.2 2.5V7.8H19.5"
      fill={accent}
      fillOpacity="0.16"
      stroke={accent}
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    {/* Inner Precision Emblem */}
    <g>{children}</g>
    {/* Extension Strip */}
    <rect x="4.6" y="15.3" width="13.8" height="4.8" rx="1.2" fill={bandBg} />
    <text
      x="11.5"
      y="18.95"
      textAnchor="middle"
      fill="#ffffff"
      fontSize="4.6"
      fontWeight="700"
      fontFamily="Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
      letterSpacing="0.35"
    >
      {badgeText}
    </text>
  </svg>
);

/** CAD MASTER Native Drawing (.cmd) — Faceted prism emblem */
export const CmdFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#0d9488" bandBg="#0d9488" badgeText="CMD">
    <path d="M9.5 6.4L13.1 8.4L11.5 12.6L7.9 10.6L9.5 6.4Z" fill="#0d9488" fillOpacity="0.22" stroke="#0d9488" strokeWidth="1.15" strokeLinejoin="round" />
    <circle cx="9.5" cy="6.4" r="0.95" fill="#0d9488" />
    <circle cx="11.5" cy="12.6" r="0.95" fill="#0d9488" />
  </FileShell>
);

/** Default CAD Drawing (.dwg) — Orthogonal precision grid emblem */
export const DwgFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#4f46e5" bandBg="#4f46e5" badgeText="DWG">
    <path d="M7.2 7.2H12.8V12.8H7.2V7.2Z" stroke="#4f46e5" strokeWidth="1.15" strokeLinejoin="round" />
    <path d="M7.2 10H12.8M10 7.2V12.8" stroke="#4f46e5" strokeWidth="0.9" strokeOpacity="0.7" />
    <circle cx="12.8" cy="7.2" r="0.95" fill="#4f46e5" />
  </FileShell>
);

/** Vector Exchange File (.dxf) — Axis vector emblem */
export const DxfFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#d97706" bandBg="#d97706" badgeText="DXF">
    <path d="M7.4 12.3L10.3 6.8L13.4 11.4" stroke="#d97706" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="7.4" cy="12.3" r="0.9" fill="#d97706" />
    <circle cx="10.3" cy="6.8" r="0.9" fill="#d97706" />
    <circle cx="13.4" cy="11.4" r="0.9" fill="#d97706" />
  </FileShell>
);

/** Terrain & Alignment LandXML (.xml) — Contour wave emblem */
export const LandXmlFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#059669" bandBg="#059669" badgeText="XML">
    <path d="M6.8 11.4C8.4 7.8 11.1 7.8 12.9 10.6" stroke="#059669" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M6.8 13C8.6 10.5 11.2 10.5 13.6 12.6" stroke="#059669" strokeWidth="1.05" strokeOpacity="0.65" strokeLinecap="round" />
  </FileShell>
);

/** Scalable Vector Sheet (.svg) — Bezier curve emblem */
export const SvgFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#7c3aed" bandBg="#7c3aed" badgeText="SVG">
    <path d="M6.8 12.4C8.2 7.2 12.2 13 13.6 7.8" stroke="#7c3aed" strokeWidth="1.2" strokeLinecap="round" />
    <circle cx="6.8" cy="12.4" r="0.9" fill="#7c3aed" />
    <circle cx="13.6" cy="7.8" r="0.9" fill="#7c3aed" />
  </FileShell>
);

/** Plotted Engineering Sheet (.pdf) — Crosshair sheet emblem */
export const PdfFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#e11d48" bandBg="#e11d48" badgeText="PDF">
    <rect x="7" y="7" width="6.5" height="5.4" rx="0.8" stroke="#e11d48" strokeWidth="1.15" />
    <path d="M8.4 9.7H12.1M8.4 11H10.9" stroke="#e11d48" strokeWidth="1" strokeLinecap="round" />
  </FileShell>
);

/** Drawing Template (.dwt) — Blueprint frame emblem */
export const DwtFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#0284c7" bandBg="#0284c7" badgeText="DWT">
    <rect x="7" y="6.8" width="6.4" height="5.8" rx="0.7" fill="#0284c7" fillOpacity="0.18" stroke="#0284c7" strokeWidth="1.1" strokeDasharray="1.8 1.2" />
  </FileShell>
);

/** Survey Points / Schedule (.csv) — Point matrix emblem */
export const CsvFileIcon: React.FC<FileIconProps> = ({ size = 20, className }) => (
  <FileShell size={size} className={className} accent="#0891b2" bandBg="#0891b2" badgeText="CSV">
    <circle cx="8" cy="8" r="0.95" fill="#0891b2" />
    <circle cx="11.2" cy="8" r="0.95" fill="#0891b2" />
    <circle cx="8" cy="11.2" r="0.95" fill="#0891b2" />
    <circle cx="11.2" cy="11.2" r="0.95" fill="#0891b2" />
  </FileShell>
);

/**
 * Automatically returns the matching original CAD MASTER file icon for a filename.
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
