import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const Base: React.FC<IconProps & { children: React.ReactNode }> = ({
  size = 18,
  className = '',
  children,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    {children}
  </svg>
);

export const ViewerOpenIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z" />
    <path d="M3.5 11.2h17" strokeOpacity="0.45" />
  </Base>
);

export const ViewerPanIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5v17M3.5 12h17" />
    <path d="M9.2 6.2 12 3.5l2.8 2.7M9.2 17.8 12 20.5l2.8-2.7M6.2 9.2 3.5 12l2.7 2.8M17.8 9.2 20.5 12l-2.7 2.8" />
  </Base>
);

export const ViewerZoomInIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10.8" cy="10.8" r="6" />
    <path d="m15.4 15.4 4.8 4.8M10.8 8v5.6M8 10.8h5.6" />
  </Base>
);

export const ViewerZoomOutIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10.8" cy="10.8" r="6" />
    <path d="m15.4 15.4 4.8 4.8M8 10.8h5.6" />
  </Base>
);

export const ViewerExtentsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
  </Base>
);

export const ViewerLayersIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m12 4 8.5 4.5L12 13 3.5 8.5 12 4Z" />
    <path d="m3.5 12.8 8.5 4.5 8.5-4.5" />
    <path d="m3.5 16.6 8.5 4.5 8.5-4.5" strokeOpacity="0.55" />
  </Base>
);

export const ViewerDistanceIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m4.5 14.5 10-10 5 5-10 10-5-5Z" />
    <path d="m8.2 10.8 2.2 2.2M11.3 7.7l2.2 2.2" />
  </Base>
);

export const ViewerAreaIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <polygon points="5,6.5 19,5 17.5,19 6.5,17" fill="currentColor" fillOpacity="0.16" />
    <circle cx="5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="19" cy="5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="17.5" cy="19" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="6.5" cy="17" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerEyeIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M2.8 12C4.8 8.3 8.1 6.2 12 6.2c3.9 0 7.2 2.1 9.2 5.8-2 3.7-5.3 5.8-9.2 5.8-3.9 0-7.2-2.1-9.2-5.8Z" />
    <circle cx="12" cy="12" r="2.5" />
  </Base>
);

export const ViewerEyeOffIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 4 20 20" />
    <path d="M9.8 6.5A9.7 9.7 0 0 1 12 6.2c3.9 0 7.2 2.1 9.2 5.8-.8 1.5-1.9 2.7-3.2 3.7" />
    <path d="M6.4 8.2C5 9.2 3.8 10.5 2.8 12c2 3.7 5.3 5.8 9.2 5.8 1.3 0 2.5-.2 3.7-.7" />
  </Base>
);

export const ViewerTrashIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 7h15M9.5 7V4.5h5V7" />
    <path d="M6.8 7l1 12.2a1.4 1.4 0 0 0 1.4 1.3h5.6a1.4 1.4 0 0 0 1.4-1.3L17.2 7" />
  </Base>
);

export const ViewerShieldIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5 19 6.5v5.3c0 4.5-3 7.6-7 8.7-4-1.1-7-4.2-7-8.7V6.5l7-3Z" />
    <path d="m9.2 12 2 2 3.8-4" />
  </Base>
);

export const ViewerSnapEndIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="1.2" />
  </Base>
);

export const ViewerSnapMidIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <polygon points="12,5.5 19,18 5,18" />
  </Base>
);

export const ViewerSnapCenterIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerCloseIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
  </Base>
);

export const ViewerStudioIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <path d="M9 4.5v15M15 4.5v15" strokeOpacity="0.6" />
  </Base>
);
