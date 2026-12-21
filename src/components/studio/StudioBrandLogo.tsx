import React from 'react';

interface StudioBrandLogoProps {
  size?: number;
}

/**
 * Original geometric precision emblem for CAD MASTER.
 * Combines a faceted drafting prism with cardinal survey ticks — zero third-party resemblance.
 */
export const StudioBrandLogo: React.FC<StudioBrandLogoProps> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect
      x="1.5"
      y="1.5"
      width="25"
      height="25"
      rx="6"
      fill="var(--cm-accent)"
    />
    <polygon
      points="14,5.5 22,14 14,22.5 6,14"
      stroke="var(--cm-accent-fg)"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M14 5.5 V22.5 M6 14 H22"
      stroke="var(--cm-accent-fg)"
      strokeWidth="1.15"
      strokeOpacity="0.65"
    />
    <circle cx="14" cy="14" r="2.2" fill="var(--cm-accent-fg)" />
  </svg>
);
