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

export const ViewerSelectIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 4.5 18 12l-5.6 1.4L9.8 19 6 4.5Z" fill="currentColor" fillOpacity="0.18" />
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

export const ViewerPropertiesIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" />
    <path d="M8.5 9h7M8.5 12.5h4.5M8.5 16h6" />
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

export const ViewerDockLeftIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <rect x="5.5" y="6.5" width="5" height="11" rx="0.8" fill="currentColor" fillOpacity="0.35" stroke="none" />
    <path d="M10.5 4.5v15" />
  </Base>
);

export const ViewerDockRightIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <rect x="13.5" y="6.5" width="5" height="11" rx="0.8" fill="currentColor" fillOpacity="0.35" stroke="none" />
    <path d="M13.5 4.5v15" />
  </Base>
);

export const ViewerFloatIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="12" height="11" rx="1.6" strokeOpacity="0.55" />
    <rect x="8.5" y="8.5" width="12" height="11" rx="1.6" fill="currentColor" fillOpacity="0.16" />
  </Base>
);

export const ViewerSaveIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 4.5h11l3 3V19a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V6a1.5 1.5 0 0 1 1-1.5Z" />
    <path d="M8.5 4.5v4.5h6V4.5M8 20v-5.5h8V20" />
  </Base>
);

export const ViewerPrintIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M7 9V4.5h10V9M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2" />
    <rect x="7" y="14" width="10" height="6" rx="0.8" />
  </Base>
);

export const ViewerExportIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 15V4.5M8 8.5l4-4 4 4" />
    <path d="M4.5 14.5v4a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-4" />
  </Base>
);

export const ViewerUndoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M8.5 8 4.5 12l4 4" />
    <path d="M4.5 12h10a4.5 4.5 0 1 1 0 9H12" />
  </Base>
);

export const ViewerRedoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M15.5 8l4 4-4 4" />
    <path d="M19.5 12h-10a4.5 4.5 0 1 0 0 9H12" />
  </Base>
);

export const ViewerSearchIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="m15.6 15.6 4.4 4.4" />
  </Base>
);

export const ViewerChevronUpIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m6.5 14.5 5.5-5.5 5.5 5.5" />
  </Base>
);

export const ViewerChevronDownIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
  </Base>
);

export const ViewerResetLayoutIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <path d="M14 4.5v15M3.5 10h10.5" />
  </Base>
);

export const ViewerMarkupIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m5 19 4.2-.8L18.6 8.8a2 2 0 0 0-2.8-2.8L6.4 15.4 5 19Z" />
    <path d="m13.8 8 2.8 2.8" />
  </Base>
);

export const ViewerCompareIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="7.5" height="14" rx="1.2" />
    <rect x="13" y="5" width="7.5" height="14" rx="1.2" strokeOpacity="0.6" />
  </Base>
);

export const ViewerGridIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 9h16M4 15h16M9 4v16M15 4v16" />
  </Base>
);

export const ViewerCommandIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m6.5 8.5 4 3.5-4 3.5M12.5 16h5" />
  </Base>
);

export const ViewerMeasureListIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4.5" width="16" height="15" rx="2" />
    <path d="M7.5 9.5h9M7.5 13h6M7.5 16.5h4" />
  </Base>
);

export const ViewerHelpIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.6 9.5a2.6 2.6 0 1 1 3.7 2.4c-.9.4-1.3.9-1.3 1.8" />
    <circle cx="12" cy="16.9" r="0.8" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerInfoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.2" />
    <circle cx="12" cy="7.9" r="0.8" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerWindowMinIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5.5 12h13" />
  </Base>
);

export const ViewerWindowMaxIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="5.5" y="5.5" width="13" height="13" rx="1.2" />
  </Base>
);

export const ViewerCubeIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="m12 3.8 7.5 4.2v8L12 20.2 4.5 16V8L12 3.8Z" />
    <path d="M12 12v8.2M12 12 4.5 8M12 12l7.5-4" strokeOpacity="0.65" />
  </Base>
);

export const ViewerPolylineDistIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 17 9.5 8l5.5 6 5-7" />
    <circle cx="4" cy="17" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="9.5" cy="8" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="15" cy="14" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="20" cy="7" r="1.6" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerAngleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 18.5h15M4.5 18.5 16 6.5" />
    <path d="M11.5 18.5a7 7 0 0 0-2-5" strokeOpacity="0.8" />
  </Base>
);

export const ViewerRadiusIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="7.5" />
    <path d="M12 12 17.3 6.7" />
    <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerSnapIntIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerCalibrateIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 12h16M4 8v8M20 8v8M12 9.5v5" />
    <path d="M7.5 10.5 4 12l3.5 1.5M16.5 10.5 20 12l-3.5 1.5" />
  </Base>
);

export const ViewerPinIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M9.5 4.5h5l-1 5 3 3v1.5h-9V12.5l3-3-1-5Z" />
    <path d="M12 14v5.5" />
  </Base>
);

export const ViewerMoreDotsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const ViewerChevronsLeftIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M11.5 7L6.5 12L11.5 17" />
    <path d="M17.5 7L12.5 12L17.5 17" />
  </Base>
);

export const ViewerChevronsRightIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 7L11.5 12L6.5 17" />
    <path d="M12.5 7L17.5 12L12.5 17" />
  </Base>
);

export const ViewerPinOffIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 3.5L20.5 20.5" />
    <path d="M9.5 4.5H14.5L13.5 9.5L15.8 11.8" />
    <path d="M9.8 10.3L7.5 12.5V14H13.8" />
    <path d="M12 14V19.5" />
  </Base>
);


