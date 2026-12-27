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
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
  >
    {children}
  </svg>
);

/* ── Tool Rail Primary Group Icons ── */

export const CmSelectIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5.5 4.5L18.5 11.2L12.6 13.1L10.7 19L5.5 4.5Z" />
    <circle cx="5.5" cy="4.5" r="1.1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmDrawIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 18.5L19.5 5.5" />
    <circle cx="4.5" cy="18.5" r="2" fill="var(--cm-surface-solid)" />
    <circle cx="19.5" cy="5.5" r="2" fill="var(--cm-surface-solid)" />
    <path d="M10 19.5H19.5" strokeOpacity="0.45" strokeDasharray="2 2.4" />
  </Base>
);

export const CmTransformIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5V20.5M3.5 12H20.5" />
    <path d="M9.5 6L12 3.5L14.5 6M9.5 18L12 20.5L14.5 18" />
    <path d="M6 9.5L3.5 12L6 14.5M18 9.5L20.5 12L18 14.5" />
    <rect x="10.2" y="10.2" width="3.6" height="3.6" rx="0.6" fill="currentColor" stroke="none" />
  </Base>
);

export const CmRefineIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 17.5L12 10L19.5 17.5" strokeOpacity="0.45" strokeDasharray="2.2 2.2" />
    <path d="M4.5 6.5H13.5C16.26 6.5 18.5 8.74 18.5 11.5V19.5" />
    <circle cx="13.5" cy="6.5" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="11.5" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const CmAnnotateIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 17V7M20 17V7" />
    <path d="M4 12H20" />
    <path d="M7.2 9.4L4 12L7.2 14.6M16.8 9.4L20 12L16.8 14.6" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const CmLibraryIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="7" height="7" rx="1.6" />
    <rect x="13" y="4" width="7" height="7" rx="1.6" />
    <rect x="4" y="13" width="7" height="7" rx="1.6" />
    <path d="M16.5 13V20M13 16.5H20" />
  </Base>
);

export const CmModel3DIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.2L19.6 7.6V16.4L12 20.8L4.4 16.4V7.6L12 3.2Z" />
    <path d="M4.4 7.6L12 12L19.6 7.6M12 12V20.8" />
    <circle cx="12" cy="3.2" r="1.15" fill="currentColor" stroke="none" />
  </Base>
);

export const CmCorridorIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 19.5C6.5 13 9 11 12 11C15 11 17.5 9 19.5 4.5" />
    <path d="M3.5 15.5C5.6 9.5 8.5 7.4 12 7.4C14.3 7.4 16.2 6.2 17.6 3.5" strokeOpacity="0.45" />
    <path d="M6.4 20.5C7.9 16.1 9.8 14.6 12 14.6C15.5 14.6 18.2 12.2 20.5 7.2" strokeOpacity="0.45" />
    <circle cx="12" cy="11" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const CmRailIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M8.5 3.5L6.5 20.5M15.5 3.5L17.5 20.5" />
    <path d="M6 7.5H18M5.4 12H18.6M4.8 16.5H19.2" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const CmSheetIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <path d="M3.5 15H20.5M13.5 15V19.5" />
    <rect x="6.5" y="7.5" width="8.5" height="5" rx="0.8" strokeOpacity="0.6" />
  </Base>
);

/* ── Header / Shell / Controls ── */

export const CmChevronDownIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 9.5L12 15L17.5 9.5" />
  </Base>
);

export const CmChevronUpIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 14.5L12 9L17.5 14.5" />
  </Base>
);

export const CmCloseIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" />
  </Base>
);

export const CmSearchIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10.8" cy="10.8" r="6" />
    <path d="M15.4 15.4L20 20" />
    <circle cx="10.8" cy="10.8" r="1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmCommandKeyIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="6" height="6" rx="1.5" />
    <rect x="14" y="4" width="6" height="6" rx="1.5" />
    <rect x="4" y="14" width="6" height="6" rx="1.5" />
    <rect x="14" y="14" width="6" height="6" rx="1.5" />
    <rect x="10" y="10" width="4" height="4" rx="0.5" fill="currentColor" stroke="none" />
  </Base>
);

export const CmUndoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M8.5 7.5L4.5 11.5L8.5 15.5" />
    <path d="M5 11.5H14C17.04 11.5 19.5 13.96 19.5 17" />
  </Base>
);

export const CmRedoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M15.5 7.5L19.5 11.5L15.5 15.5" />
    <path d="M19 11.5H10C6.96 11.5 4.5 13.96 4.5 17" />
  </Base>
);

export const CmSaveIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 4H15.5L20 8.5V19C20 19.55 19.55 20 19 20H5C4.45 20 4 19.55 4 19V5C4 4.45 4.45 4 5 4Z" />
    <path d="M8 4V9H14.5V4" />
    <rect x="7.5" y="13" width="9" height="7" rx="1" />
  </Base>
);

export const CmInspectorIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.2" />
    <path d="M14 4.5V19.5" />
    <path d="M16.3 9H18.2M16.3 12H18.2" strokeOpacity="0.7" />
  </Base>
);

export const CmSunIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4" />
  </Base>
);

export const CmMoonIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M19.5 14.2A7.8 7.8 0 0 1 9.8 4.5A7.8 7.8 0 1 0 19.5 14.2Z" />
    <circle cx="16.5" cy="7" r="1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmSystemIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" />
    <path d="M8.5 19.5H15.5M12 16V19.5" />
    <path d="M12 4.5V16" strokeOpacity="0.45" />
  </Base>
);

export const CmNewFileIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 3.5H14L19 8.5V20C19 20.55 18.55 21 18 21H6C5.45 21 5 20.55 5 20V4.5C5 3.95 5.45 3.5 6 3.5Z" />
    <path d="M12 10.5V16.5M9 13.5H15" />
  </Base>
);

export const CmOpenFileIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.5L11.5 7.8H18.5C19.6 7.8 20.5 8.7 20.5 9.8V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V7.5Z" />
    <path d="M3.5 11H20.5" strokeOpacity="0.5" />
  </Base>
);

export const CmPlotIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M7 9V4H17V9" />
    <rect x="4" y="9" width="16" height="8" rx="1.8" />
    <rect x="7" y="14" width="10" height="6" rx="0.8" fill="var(--cm-surface-solid)" />
  </Base>
);

export const CmUnitsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="8" width="17" height="8" rx="1.5" />
    <path d="M7.5 8V11.5M11 8V10.5M14.5 8V11.5M18 8V10.5" />
  </Base>
);

export const CmPrefsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 7.5H14M18 7.5H20M4 16.5H8M12 16.5H20" />
    <circle cx="16" cy="7.5" r="2" />
    <circle cx="10" cy="16.5" r="2" />
  </Base>
);

export const CmCloudIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M7.2 18.5H17.2C19.3 18.5 21 16.8 21 14.7C21 12.8 19.6 11.2 17.8 10.9C17.2 7.8 14.5 5.5 11.3 5.5C8.2 5.5 5.6 7.7 4.9 10.6C3.7 11.2 3 12.6 3 14.2C3 16.6 4.9 18.5 7.2 18.5Z" />
    <path d="M12 11.2V16M9.8 13.4L12 11.2L14.2 13.4" />
  </Base>
);

/* ── Command & Precision Dock ── */

export const CmTerminalIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5.5 7.5L10.5 12L5.5 16.5" />
    <path d="M12.5 16.5H19" />
    <circle cx="19" cy="16.5" r="1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmGridIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 8.5H20M4 15.5H20M8.5 4V20M15.5 4V20" strokeOpacity="0.85" />
    <circle cx="8.5" cy="8.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="15.5" r="1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmOrthoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5.5 5V18.5H19" />
    <path d="M5.5 13.5H10.5V18.5" strokeOpacity="0.6" />
    <circle cx="5.5" cy="18.5" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const CmSnapIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 4.5V12.5C6.5 15.54 8.96 18 12 18C15.04 18 17.5 15.54 17.5 12.5V4.5" />
    <path d="M4.5 7.5H8.5M15.5 7.5H19.5" />
    <circle cx="12" cy="18" r="1.3" fill="currentColor" stroke="none" />
  </Base>
);

export const CmPolarIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="7.5" strokeOpacity="0.6" />
    <path d="M12 12L17.5 6.5" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const CmFitViewIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 9V4.5H9M15 4.5H19.5V9M19.5 15V19.5H15M9 19.5H4.5V15" />
    <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
  </Base>
);

/* ── Context Bar & Inspector Controls ── */

export const CmMoveIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4V20M4 12H20" />
    <path d="M9.5 6.5L12 4L14.5 6.5M9.5 17.5L12 20L14.5 17.5M6.5 9.5L4 12L6.5 14.5M17.5 9.5L20 12L17.5 14.5" />
  </Base>
);

export const CmCopyIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
    <path d="M15.5 8.5V6.5C15.5 5.4 14.6 4.5 13.5 4.5H6.5C5.4 4.5 4.5 5.4 4.5 6.5V13.5C4.5 14.6 5.4 15.5 6.5 15.5H8.5" />
  </Base>
);

export const CmRotateIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M19.2 12A7.2 7.2 0 1 1 16.5 6.4" />
    <path d="M19.5 4V8.5H15" />
  </Base>
);

export const CmMirrorIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4V20" strokeDasharray="2 2.4" />
    <path d="M4.5 16.5L9 7.5V16.5H4.5Z" />
    <path d="M19.5 16.5L15 7.5V16.5H19.5Z" fill="currentColor" fillOpacity="0.18" />
  </Base>
);

export const CmTrashIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 7H19.5M9.5 7V4.5H14.5V7" />
    <path d="M6.8 7L7.8 19.2C7.85 19.9 8.45 20.5 9.15 20.5H14.85C15.55 20.5 16.15 19.9 16.2 19.2L17.2 7" />
    <path d="M10.5 11.2V16.2M13.5 11.2V16.2" />
  </Base>
);

export const CmLayersIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L20.5 8.5L12 13L3.5 8.5L12 4Z" />
    <path d="M3.5 12.8L12 17.3L20.5 12.8" />
    <path d="M3.5 16.6L12 21.1L20.5 16.6" strokeOpacity="0.55" />
  </Base>
);

export const CmPropsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 6.5H20M4 12H20M4 17.5H20" strokeOpacity="0.55" />
    <circle cx="8.5" cy="6.5" r="2" fill="var(--cm-surface-solid)" />
    <circle cx="15.5" cy="12" r="2" fill="var(--cm-surface-solid)" />
    <circle cx="10.5" cy="17.5" r="2" fill="var(--cm-surface-solid)" />
  </Base>
);

export const CmSparkIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L14.3 9.7L20.5 12L14.3 14.3L12 20.5L9.7 14.3L3.5 12L9.7 9.7L12 3.5Z" />
  </Base>
);

export const CmPlusIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 5V19M5 12H19" />
  </Base>
);

export const CmEyeIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M2.8 12C4.8 8.3 8.1 6.2 12 6.2C15.9 6.2 19.2 8.3 21.2 12C19.2 15.7 15.9 17.8 12 17.8C8.1 17.8 4.8 15.7 2.8 12Z" />
    <circle cx="12" cy="12" r="2.6" />
  </Base>
);

export const CmEyeOffIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 4L20 20" />
    <path d="M9.8 6.5A9.7 9.7 0 0 1 12 6.2C15.9 6.2 19.2 8.3 21.2 12C20.4 13.5 19.3 14.7 18 15.7" />
    <path d="M6.4 8.2C5 9.2 3.8 10.5 2.8 12C4.8 15.7 8.1 17.8 12 17.8C13.3 17.8 14.5 17.6 15.7 17.1" />
  </Base>
);

export const CmLockIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V7.5A3.5 3.5 0 0 1 15.5 7.5V10.5" />
    <circle cx="12" cy="15.5" r="1.15" fill="currentColor" stroke="none" />
  </Base>
);

export const CmUnlockIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V7.5A3.5 3.5 0 0 1 14.8 5.4" />
    <circle cx="12" cy="15.5" r="1.15" fill="currentColor" stroke="none" />
  </Base>
);

/* ── Docking, Window & Toolbar Icons (100% original CAD MASTER) ── */

export const CmGripDotsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="9" cy="7" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="7" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="9" cy="17" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="17" r="1.1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmGripLineIcon: React.FC<IconProps & { orientation?: 'vertical' | 'horizontal' }> = ({
  size = 16,
  className = '',
  orientation = 'vertical',
}) =>
  orientation === 'horizontal' ? (
    <svg
      width={size}
      height={6}
      viewBox="0 0 24 6"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="1" y="1.75" width="22" height="2.5" rx="1.25" fill="currentColor" />
    </svg>
  ) : (
    <svg
      width={6}
      height={size}
      viewBox="0 0 6 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect x="1.75" y="1" width="2.5" height="22" rx="1.25" fill="currentColor" />
    </svg>
  );

export const CmDockLeftIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <rect x="5.5" y="6.5" width="5" height="11" rx="0.9" fill="currentColor" fillOpacity="0.28" />
  </Base>
);

export const CmDockRightIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <rect x="13.5" y="6.5" width="5" height="11" rx="0.9" fill="currentColor" fillOpacity="0.28" />
  </Base>
);

export const CmDockTopIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <rect x="5.5" y="6.5" width="13" height="4.5" rx="0.9" fill="currentColor" fillOpacity="0.28" />
  </Base>
);

export const CmDockBottomIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <rect x="5.5" y="13" width="13" height="4.5" rx="0.9" fill="currentColor" fillOpacity="0.28" />
  </Base>
);

export const CmFloatWindowIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="8" width="12" height="11" rx="1.8" />
    <path d="M8.5 8V5.8C8.5 4.9 9.2 4.2 10.1 4.2H18.4C19.3 4.2 20 4.9 20 5.8V13.4C20 14.3 19.3 15 18.4 15H16" />
  </Base>
);

export const CmWinMinIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 12H19" />
  </Base>
);

export const CmWinMaxIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="5.5" y="5.5" width="13" height="13" rx="1.4" />
  </Base>
);

export const CmLayoutResetIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 12A7.5 7.5 0 1 1 7.2 17.8" />
    <path d="M4.5 7V12H9.5" />
    <rect x="10.2" y="10.2" width="3.6" height="3.6" rx="0.7" fill="currentColor" stroke="none" />
  </Base>
);

export const CmCheckIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5.5 12.5L10 17L18.5 7.5" />
  </Base>
);

export const CmLineIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 19L19 5" />
    <circle cx="5" cy="19" r="1.8" fill="var(--cm-surface-solid)" />
    <circle cx="19" cy="5" r="1.8" fill="var(--cm-surface-solid)" />
  </Base>
);

export const CmPolylineIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 17.5L9.5 8.5L14.5 14.5L20 6.5" />
    <circle cx="4" cy="17.5" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="9.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="14.5" cy="14.5" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="20" cy="6.5" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const CmRectIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4.5" y="6" width="15" height="12" rx="1.2" />
    <circle cx="4.5" cy="6" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="19.5" cy="18" r="1.1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmCircleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </Base>
);

export const CmArcIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 17.5A9.5 9.5 0 0 1 19 6.5" />
    <circle cx="5" cy="17.5" r="1.5" fill="var(--cm-surface-solid)" />
    <circle cx="19" cy="6.5" r="1.5" fill="var(--cm-surface-solid)" />
  </Base>
);

export const CmPolygonIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <polygon points="12,4 19.2,8.2 19.2,15.8 12,20 4.8,15.8 4.8,8.2" />
  </Base>
);

export const CmEllipseIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <ellipse cx="12" cy="12" rx="8.5" ry="5.2" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const CmSplineIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 17.5C6.5 6 11.5 6 12 12C12.5 18 17.5 18 20 6.5" />
    <circle cx="4" cy="17.5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="20" cy="6.5" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const CmPointIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 6V18M6 12H18" strokeOpacity="0.5" />
    <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
  </Base>
);

export const CmTrimIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 19L19 5" />
    <path d="M5 5L11.5 11.5" />
    <path d="M14.5 14.5L19 19" strokeDasharray="2 2.4" strokeOpacity="0.55" />
  </Base>
);

export const CmExtendIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M18.5 5V19" />
    <path d="M4 12H17" />
    <path d="M13 8.5L17 12L13 15.5" />
  </Base>
);

export const CmOffsetIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 16.5C8 9 13 6.5 19.5 6.5" />
    <path d="M7.5 19C10.5 13 14.2 11 19.5 11" strokeDasharray="2.2 2.2" />
  </Base>
);

export const CmScaleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="12" width="8" height="8" rx="1" />
    <rect x="4" y="4" width="16" height="16" rx="1.6" strokeDasharray="2.2 2.2" strokeOpacity="0.6" />
    <path d="M12.5 11.5L17.5 6.5M14 6.5H17.5V10" />
  </Base>
);

export const CmFilletIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 19V11A6 6 0 0 1 11 5H19" />
    <path d="M5 11V5H11" strokeDasharray="2 2" strokeOpacity="0.45" />
  </Base>
);

export const CmChamferIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 19V11L11 5H19" />
    <path d="M5 11V5H11" strokeDasharray="2 2" strokeOpacity="0.45" />
  </Base>
);

export const CmJoinIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 12H9.5M14.5 12H20" />
    <circle cx="12" cy="12" r="2.6" />
  </Base>
);

export const CmExplodeIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4.5V8M12 16V19.5M4.5 12H8M16 12H19.5" />
    <path d="M6.8 6.8L9.2 9.2M14.8 14.8L17.2 17.2M17.2 6.8L14.8 9.2M9.2 14.8L6.8 17.2" />
  </Base>
);

export const CmArrayIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1" />
  </Base>
);

export const CmTextIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 6.5H19M12 6.5V18.5M9 18.5H15" />
  </Base>
);

export const CmLeaderIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 17.5L11.5 8H19" />
    <path d="M4.5 13.5L5 17.5L9 16.5" />
  </Base>
);

export const CmTableIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="1.4" />
    <path d="M3.5 9.5H20.5M3.5 14H20.5M10 9.5V19" />
  </Base>
);

export const CmHatchIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4.5" width="16" height="15" rx="1.4" />
    <path d="M4 11L10.5 4.5M4 17.5L17 4.5M9 19.5L20 8.5M15.5 19.5L20 15" strokeOpacity="0.7" />
  </Base>
);

export const CmMeasureIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4 15L15 4L20 9L9 20L4 15Z" />
    <path d="M8.5 10.5L10.5 12.5M11.5 7.5L13.5 9.5" />
  </Base>
);

export const CmPanelsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <path d="M9 4.5V19.5M15 4.5V19.5M9 12H15" />
  </Base>
);

export const CmAreaIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <polygon points="5,6 19,5 17,19 7,17" fill="currentColor" fillOpacity="0.14" />
    <circle cx="5" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="19" cy="5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="17" cy="19" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="7" cy="17" r="1.2" fill="currentColor" stroke="none" />
  </Base>
);

export const CmPinIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M9 4.5H15L14 10L17.5 13H6.5L10 10L9 4.5Z" />
    <path d="M12 13V20" />
  </Base>
);

export const CmPlatformIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M4.5 12H19.5M12 4C14.6 6.4 15.8 9.2 15.8 12C15.8 14.8 14.6 17.6 12 20C9.4 17.6 8.2 14.8 8.2 12C8.2 9.2 9.4 6.4 12 4Z" strokeOpacity="0.7" />
  </Base>
);

export const CmDiffIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="5" width="7" height="14" rx="1.2" />
    <rect x="13" y="5" width="7" height="14" rx="1.2" strokeDasharray="2 2" />
    <path d="M9.5 12H14.5" />
  </Base>
);

export const CmBlocksIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.5 7.8L12 12.1L4.5 7.8L12 3.5Z" />
    <path d="M4.5 7.8V16.2L12 20.5V12.1M19.5 7.8V16.2L12 20.5" />
  </Base>
);

export const CmFolderIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 7.2C3.5 6.1 4.4 5.2 5.5 5.2H9.3L11.2 7.3H18.5C19.6 7.3 20.5 8.2 20.5 9.3V17C20.5 18.1 19.6 19 18.5 19H5.5C4.4 19 3.5 18.1 3.5 17V7.2Z" />
  </Base>
);

export const CmArrowLeftIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M19 12H5.5M11 6.5L5.5 12L11 17.5" />
  </Base>
);

export const CmArrowRightIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 12H18.5M13 6.5L18.5 12L13 17.5" />
  </Base>
);

export const CmArrowUpIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 19V5.5M6.5 11L12 5.5L17.5 11" />
  </Base>
);

export const CmRefreshIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M19.5 12A7.5 7.5 0 1 1 17.3 6.7L19.5 9" />
    <path d="M19.5 4.5V9H15" />
  </Base>
);

export const CmListViewIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M8.5 6.5H19.5M8.5 12H19.5M8.5 17.5H19.5" />
    <circle cx="4.8" cy="6.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.8" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.8" cy="17.5" r="1" fill="currentColor" stroke="none" />
  </Base>
);

export const CmGridViewIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
  </Base>
);

export const CmClockIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.2" />
    <path d="M12 7.5V12.2L15.2 14" />
  </Base>
);

export const CmDatabaseIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <ellipse cx="12" cy="6.2" rx="7.2" ry="2.7" />
    <path d="M4.8 6.2V12C4.8 13.5 8 14.7 12 14.7C16 14.7 19.2 13.5 19.2 12V6.2" />
    <path d="M4.8 12V17.8C4.8 19.3 8 20.5 12 20.5C16 20.5 19.2 19.3 19.2 17.8V12" />
  </Base>
);

export const CmPreviewIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="1.8" />
    <path d="M13.5 4.5V19.5" />
    <path d="M6.5 9.5H10.5M6.5 13H10.5" strokeOpacity="0.6" />
  </Base>
);

export const CmHardDriveIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 13L6.4 5.9C6.6 5.1 7.3 4.5 8.1 4.5H15.9C16.7 4.5 17.4 5.1 17.6 5.9L19.5 13" />
    <rect x="3.5" y="13" width="17" height="6.5" rx="1.6" />
    <circle cx="16.8" cy="16.25" r="0.9" fill="currentColor" stroke="none" />
  </Base>
);

export const CmMoreDotsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const CmChevronsLeftIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M11.5 7L6.5 12L11.5 17" />
    <path d="M17.5 7L12.5 12L17.5 17" />
  </Base>
);

export const CmChevronsRightIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6.5 7L11.5 12L6.5 17" />
    <path d="M12.5 7L17.5 12L12.5 17" />
  </Base>
);

export const CmPinOffIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 3.5L20.5 20.5" />
    <path d="M9 4.5H15L14 10L16.3 12" />
    <path d="M9.6 10.2L6.5 13H13.2" />
    <path d="M12 13V20" />
  </Base>
);

export const CmGroupsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="2.5 2" />
    <rect x="6.5" y="6.5" width="5.5" height="5.5" rx="0.8" />
    <circle cx="14.7" cy="14.7" r="3" />
  </Base>
);

export const CmXrefsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 4.5H12.5L15.5 7.5V19.5H5V4.5Z" />
    <path d="M12.5 4.5V7.5H15.5" />
    <path d="M12.5 14H19.5" />
    <path d="M17 11.5L19.5 14L17 16.5" />
  </Base>
);

export const CmTextStyleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 18.5L9.5 5.5L14.5 18.5" />
    <path d="M6.4 14H12.6" />
    <path d="M16.5 9.5H20.5" />
    <path d="M18.5 9.5V18.5" />
    <path d="M16.5 18.5H20.5" />
  </Base>
);

export const CmDimStyleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 5.5V18.5" />
    <path d="M19.5 5.5V18.5" />
    <path d="M5.5 12H18.5" />
    <path d="M8.5 9.5L5.5 12L8.5 14.5" />
    <path d="M15.5 9.5L18.5 12L15.5 14.5" />
  </Base>
);

export const CmPointStyleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="6" />
    <path d="M12 3.5V20.5" />
    <path d="M3.5 12H20.5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </Base>
);

export const CmDrawingSettingsIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="3.2" />
    <path d="M12 3.2V5.6M12 18.4V20.8M3.2 12H5.6M18.4 12H20.8" />
    <path d="M5.8 5.8L7.5 7.5M16.5 16.5L18.2 18.2M18.2 5.8L16.5 7.5M7.5 16.5L5.8 18.2" />
  </Base>
);

export const CmCivil3DEngineeringIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M3.5 17.5L8.5 10L12.5 14L16.5 7.5L20.5 17.5H3.5Z" />
    <path d="M3.5 20.5C7 18.5 10.5 20 14 18.5C16.5 17.5 18.5 18 20.5 17.5" strokeDasharray="2 1.8" />
  </Base>
);

export const CmAttributeIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 12.2V5.5H11.2L19.5 13.8L12.8 20.5L4.5 12.2Z" />
    <circle cx="8.7" cy="9.2" r="1.2" fill="currentColor" stroke="none" />
    <path d="M11.2 13.5L14.5 16.8" />
  </Base>
);

export const CmDynamicBlockIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M11 4L18 8V16L11 20L4 16V8L11 4Z" />
    <path d="M11 12L18 8M11 12L4 8M11 12V20" />
    <path d="M17.5 4.5L20.5 4.5L18.8 7.5L21 7.5" strokeWidth="1.6" />
  </Base>
);

/* ── View Projection Presets (Original Isometric Cube Icons) ── */

export const CmViewTopIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8L12 12L5 8L12 4Z" fill="currentColor" fillOpacity="0.32" />
    <path d="M5 8V16L12 20L19 16V8" strokeOpacity="0.55" />
    <path d="M12 12V20" strokeOpacity="0.55" />
  </Base>
);

export const CmViewBottomIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8L12 12L5 8L12 4Z" strokeOpacity="0.5" />
    <path d="M5 8V16L12 20L19 16V8" strokeOpacity="0.5" />
    <path d="M5 16L12 20L19 16L12 12L5 16Z" fill="currentColor" fillOpacity="0.34" />
  </Base>
);

export const CmViewFrontIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 8L12 12V20L5 16V8Z" fill="currentColor" fillOpacity="0.34" />
    <path d="M12 4L19 8V16L12 20" strokeOpacity="0.55" />
    <path d="M12 4L5 8M19 8L12 12" strokeOpacity="0.55" />
  </Base>
);

export const CmViewBackIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 8L12 4L19 8V16" strokeOpacity="0.5" strokeDasharray="2 1.8" />
    <path d="M12 4V12L19 16V8L12 4Z" fill="currentColor" fillOpacity="0.28" />
    <path d="M5 8V16L12 20L19 16" strokeOpacity="0.65" />
  </Base>
);

export const CmViewLeftIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8L12 12L5 8L12 4Z" strokeOpacity="0.55" />
    <path d="M5 8V16L12 20V12L5 8Z" fill="currentColor" fillOpacity="0.38" />
    <path d="M12 20L19 16V8" strokeOpacity="0.45" />
    <path d="M2.5 12H5.5" />
  </Base>
);

export const CmViewRightIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8L12 12L5 8L12 4Z" strokeOpacity="0.55" />
    <path d="M12 12L19 8V16L12 20V12Z" fill="currentColor" fillOpacity="0.38" />
    <path d="M5 8V16L12 20" strokeOpacity="0.45" />
    <path d="M18.5 12H21.5" />
  </Base>
);

export const CmViewSwIsoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8V16L12 20L5 16V8L12 4Z" />
    <path d="M5 8L12 12L19 8M12 12V20" strokeOpacity="0.6" />
    <path d="M3.5 20.5L7.5 16.5M3.5 20.5H6.8M3.5 20.5V17.2" />
  </Base>
);

export const CmViewSeIsoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8V16L12 20L5 16V8L12 4Z" />
    <path d="M5 8L12 12L19 8M12 12V20" strokeOpacity="0.6" />
    <path d="M20.5 20.5L16.5 16.5M20.5 20.5H17.2M20.5 20.5V17.2" />
  </Base>
);

export const CmViewNeIsoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8V16L12 20L5 16V8L12 4Z" />
    <path d="M5 8L12 12L19 8M12 12V20" strokeOpacity="0.6" />
    <path d="M20.5 3.5L16.5 7.5M20.5 3.5H17.2M20.5 3.5V6.8" />
  </Base>
);

export const CmViewNwIsoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4L19 8V16L12 20L5 16V8L12 4Z" />
    <path d="M5 8L12 12L19 8M12 12V20" strokeOpacity="0.6" />
    <path d="M3.5 3.5L7.5 7.5M3.5 3.5H6.8M3.5 3.5V6.8" />
  </Base>
);

/* ── Zoom & Navigation Icons ── */

export const CmZoomAllIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="1.6" strokeDasharray="2.5 2" strokeOpacity="0.65" />
    <circle cx="10.8" cy="10.8" r="4.2" />
    <path d="M14 14L17.6 17.6" />
    <path d="M8.5 10.8H13.1M10.8 8.5V13.1" strokeOpacity="0.6" />
  </Base>
);

export const CmZoomCenterIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="6" />
    <path d="M15.4 15.4L20 20" />
    <path d="M11 7.6V14.4M7.6 11H14.4" />
    <circle cx="11" cy="11" r="1.3" fill="currentColor" stroke="none" />
  </Base>
);

export const CmZoomScaleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10.5" cy="10.5" r="5.8" />
    <path d="M14.7 14.7L19.5 19.5" />
    <path d="M8.4 8.4L12.6 12.6M12.6 8.4L8.4 12.6" />
  </Base>
);

export const CmZoomObjectIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1" fill="currentColor" fillOpacity="0.25" />
    <circle cx="13.5" cy="13.5" r="4.8" />
    <path d="M17 17L20.5 20.5" />
  </Base>
);

export const CmZoomRealtimeIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="10.5" cy="11.5" r="5.5" />
    <path d="M14.6 15.6L19 20" />
    <path d="M19 4.5V10.5M17.2 6.5L19 4.5L20.8 6.5M17.2 8.5L19 10.5L20.8 8.5" />
  </Base>
);

/* ── Coordinate System (UCS) Icons ── */

export const CmUcsWorldIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="7.5" cy="16.5" r="3" />
    <path d="M7.5 13.5V4.5M5.5 6.5L7.5 4.5L9.5 6.5" />
    <path d="M10.5 16.5H19.5M17.5 14.5L19.5 16.5L17.5 18.5" />
    <circle cx="16.5" cy="7.5" r="2.8" strokeOpacity="0.7" />
  </Base>
);

export const CmUcsOriginIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 18V5M4 7L6 5L8 7" />
    <path d="M6 18H19M17 16L19 18L17 20" />
    <circle cx="6" cy="18" r="2.4" fill="currentColor" fillOpacity="0.4" />
    <path d="M12.5 11.5L17.5 6.5" strokeDasharray="2 1.8" />
  </Base>
);

export const CmUcsRotatePosIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 18V7M4.2 8.8L6 7L7.8 8.8" strokeOpacity="0.6" />
    <path d="M6 18H17M15.2 16.2L17 18L15.2 19.8" strokeOpacity="0.6" />
    <path d="M19 12A7 7 0 0 0 12 5" />
    <path d="M14.2 3.2L12 5L14.2 6.8" />
  </Base>
);

export const CmUcsRotateNegIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M6 18V7M4.2 8.8L6 7L7.8 8.8" strokeOpacity="0.6" />
    <path d="M6 18H17M15.2 16.2L17 18L15.2 19.8" strokeOpacity="0.6" />
    <path d="M12 5A7 7 0 0 1 19 12" />
    <path d="M17.2 9.8L19 12L20.8 9.8" />
  </Base>
);

export const CmUcsIconToggleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="2" strokeOpacity="0.45" strokeDasharray="2 2" />
    <path d="M8.5 16.5V8M6.8 9.8L8.5 8L10.2 9.8" />
    <path d="M8.5 16.5H17M15.2 14.8L17 16.5L15.2 18.2" />
  </Base>
);

export const CmUcsAtOriginIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 12V4.5M10.2 6.3L12 4.5L13.8 6.3" />
    <path d="M12 12H19.5M17.7 10.2L19.5 12L17.7 13.8" />
    <circle cx="12" cy="12" r="2.2" />
    <path d="M5 19L10.2 13.8" strokeOpacity="0.6" strokeDasharray="2 1.8" />
  </Base>
);

/* ── Visual Style Shading Icons ── */

export const CmVs2dWireIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4.5" y="4.5" width="15" height="15" rx="1" />
    <path d="M4.5 12H19.5M12 4.5V19.5" strokeOpacity="0.55" />
  </Base>
);

export const CmVs3dWireIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.2 7.5V16.5L12 20.5L4.8 16.5V7.5L12 3.5Z" />
    <path d="M4.8 7.5L12 11.5L19.2 7.5M12 11.5V20.5" />
    <path d="M12 3.5V12.5M4.8 16.5L12 12.5L19.2 16.5" strokeOpacity="0.35" strokeDasharray="1.8 1.8" />
  </Base>
);

export const CmVsHiddenIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.2 7.5V16.5L12 20.5L4.8 16.5V7.5L12 3.5Z" fill="var(--cm-surface-solid)" />
    <path d="M4.8 7.5L12 11.5L19.2 7.5M12 11.5V20.5" />
  </Base>
);

export const CmVsConceptualIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.2 7.5L12 11.5L4.8 7.5L12 3.5Z" fill="#38bdf8" fillOpacity="0.45" />
    <path d="M4.8 7.5L12 11.5V20.5L4.8 16.5V7.5Z" fill="#0ea5e9" fillOpacity="0.28" />
    <path d="M12 11.5L19.2 7.5V16.5L12 20.5V11.5Z" fill="#0284c7" fillOpacity="0.65" />
  </Base>
);

export const CmVsRealisticIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="7.8" fill="currentColor" fillOpacity="0.25" />
    <circle cx="9.6" cy="9.2" r="2.2" fill="currentColor" fillOpacity="0.55" stroke="none" />
    <path d="M7.5 16.5A6.5 6.5 0 0 0 17 11" strokeOpacity="0.7" />
  </Base>
);

export const CmVsShadedIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.2 7.5L12 11.5L4.8 7.5L12 3.5Z" fill="currentColor" fillOpacity="0.2" stroke="none" />
    <path d="M4.8 7.5L12 11.5V20.5L4.8 16.5V7.5Z" fill="currentColor" fillOpacity="0.42" stroke="none" />
    <path d="M12 11.5L19.2 7.5V16.5L12 20.5V11.5Z" fill="currentColor" fillOpacity="0.68" stroke="none" />
  </Base>
);

export const CmVsShadedEdgesIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.2 7.5L12 11.5L4.8 7.5L12 3.5Z" fill="currentColor" fillOpacity="0.22" />
    <path d="M4.8 7.5L12 11.5V20.5L4.8 16.5V7.5Z" fill="currentColor" fillOpacity="0.38" />
    <path d="M12 11.5L19.2 7.5V16.5L12 20.5V11.5Z" fill="currentColor" fillOpacity="0.6" />
  </Base>
);

export const CmVsXrayIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.5L19.2 7.5V16.5L12 20.5L4.8 16.5V7.5L12 3.5Z" fill="currentColor" fillOpacity="0.14" strokeOpacity="0.85" />
    <path d="M4.8 7.5L12 11.5L19.2 7.5M12 11.5V20.5" strokeOpacity="0.5" />
    <path d="M12 3.5V12.5M4.8 16.5L12 12.5L19.2 16.5" strokeDasharray="1.8 1.6" strokeOpacity="0.8" />
  </Base>
);

export const CmVsSketchyIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 6C8.5 5.2 15.5 6.8 19.5 5.8" />
    <path d="M4.8 18C9 18.8 15 17.2 19.8 18.2" />
    <path d="M5.5 4.8C4.8 9.2 6.2 14.8 5.2 19.2" />
    <path d="M18.5 4.5C19.2 9.5 17.8 14.5 18.8 19.5" />
  </Base>
);

export const CmViewCubeToggleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 4.5L18.5 8.2V15.8L12 19.5L5.5 15.8V8.2L12 4.5Z" />
    <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
    <path d="M12 2.2V4.5M12 19.5V21.8" strokeOpacity="0.55" />
  </Base>
);

export const CmNavBarToggleIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="8.5" y="3.5" width="7" height="17" rx="2" />
    <circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="16.5" r="1.1" fill="currentColor" stroke="none" />
  </Base>
);

/* ── Draw Order Icons ── */

export const CmOrderFrontIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="9" width="10.5" height="10.5" rx="1.4" strokeOpacity="0.45" strokeDasharray="2 1.8" />
    <rect x="9.5" y="4.5" width="10.5" height="10.5" rx="1.4" fill="currentColor" fillOpacity="0.34" />
  </Base>
);

export const CmOrderBackIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="9.5" y="4.5" width="10.5" height="10.5" rx="1.4" strokeOpacity="0.45" strokeDasharray="2 1.8" />
    <rect x="4" y="9" width="10.5" height="10.5" rx="1.4" fill="currentColor" fillOpacity="0.34" />
  </Base>
);

export const CmOrderAboveIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 17H19" strokeOpacity="0.5" />
    <path d="M12 14V5M8.5 8.5L12 5L15.5 8.5" />
  </Base>
);

export const CmOrderUnderIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M5 7H19" strokeOpacity="0.5" />
    <path d="M12 10V19M8.5 15.5L12 19L15.5 15.5" />
  </Base>
);

export const CmOrderTextFrontIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3.5" y="5.5" width="11" height="13" rx="1.2" strokeOpacity="0.45" />
    <path d="M11 8H20.5M15.75 8V18" strokeWidth="2" />
  </Base>
);

export const CmOrderHatchBackIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="1.4" strokeOpacity="0.55" />
    <path d="M4 11L11 4M4 18L18 4M11 20L20 11" strokeOpacity="0.7" />
    <circle cx="14.5" cy="14.5" r="3.5" fill="var(--cm-surface-solid)" />
  </Base>
);

export const CmOrderWipeoutBackIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="4" y="4" width="16" height="16" rx="1.4" strokeDasharray="2.5 2" />
    <path d="M7.5 16.5L16.5 7.5" strokeOpacity="0.65" />
    <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.25" />
  </Base>
);

/* ── Window, Display & Dialog Icons ── */

export const CmDisplayIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <rect x="3" y="4.5" width="18" height="12" rx="1.6" />
    <path d="M8.5 20H15.5M12 16.5V20" />
  </Base>
);

export const CmFullscreenIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M4.5 9.5V4.5H9.5" />
    <path d="M14.5 4.5H19.5V9.5" />
    <path d="M19.5 14.5V19.5H14.5" />
    <path d="M9.5 19.5H4.5V14.5" />
  </Base>
);

export const CmExitFullscreenIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M9.5 4.5V9.5H4.5" />
    <path d="M19.5 9.5H14.5V4.5" />
    <path d="M14.5 19.5V14.5H19.5" />
    <path d="M4.5 14.5H9.5V19.5" />
  </Base>
);

export const CmWarningIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <path d="M12 3.8L20.4 19H3.6L12 3.8Z" />
    <path d="M12 9.5V13.6" />
    <circle cx="12" cy="16.4" r="0.85" fill="currentColor" stroke="none" />
  </Base>
);

export const CmInfoIcon: React.FC<IconProps> = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.2" />
    <path d="M12 11.2V16.2" />
    <circle cx="12" cy="7.9" r="0.85" fill="currentColor" stroke="none" />
  </Base>
);

