import React, { useState } from 'react';

interface StudioBrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Modern digital CAD MASTER brand emblem.
 * Uses the unified app icon artwork (./app-icon.png) with an exact geometric SVG fallback
 * so the in-app mark always matches Web, PWA, Windows EXE, and Android icons.
 */
export const StudioBrandLogo: React.FC<StudioBrandLogoProps> = ({ size = 24, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="./app-icon.png"
        alt="CAD MASTER"
        width={size}
        height={size}
        draggable={false}
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`shrink-0 rounded-[22%] object-contain select-none ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id="cmLogoGrad" x1="6" y1="5" x2="26" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="7" fill="#0B111A" />
      <polygon
        points="16,5.5 25.5,11 25.5,21 16,26.5 6.5,21 6.5,11"
        stroke="url(#cmLogoGrad)"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M16 5.5V26.5M6.5 11L25.5 21M25.5 11L6.5 21"
        stroke="#5EEAD4"
        strokeOpacity="0.4"
        strokeWidth="1"
      />
      <path
        d="M10.5 14L16 10.8L21.5 14M6.5 16L16 21.4L25.5 16"
        stroke="url(#cmLogoGrad)"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="1.4" fill="#FFFFFF" />
    </svg>
  );
};
