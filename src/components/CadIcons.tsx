import React from 'react';
import type { CadCommandId } from '../engine/commands';

export const CadBrandLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  if (imgFailed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <defs>
          <linearGradient id="cmBrandGrad" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2DD4BF" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="#0B111A" />
        <polygon points="32,11 51,22 51,42 32,53 13,42 13,22" stroke="url(#cmBrandGrad)" strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M32 11V53M13 22L51 42M51 22L13 42" stroke="#5EEAD4" strokeOpacity="0.4" strokeWidth="1.8" />
        <path d="M21 28L32 21.5L43 28M13 32L32 42.8L51 32" stroke="url(#cmBrandGrad)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="32" cy="32" r="2.6" fill="#FFFFFF" />
      </svg>
    );
  }
  return (
    <img
      src="./app-icon.png"
      alt="CAD MASTER"
      width={size}
      height={size}
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`rounded-[22%] object-contain shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

export const UNIVERSAL_CAD_ICON_IDS = [
  // Draw (18)
  'LINE', 'PLINE', 'XLINE', 'RAY', 'MLINE', 'CIRCLE', 'ARC', 'ELLIPSE', 'RECTANG',
  'POLYGON', 'SPLINE', 'POINT', 'HATCH', 'BHATCH', 'GRADIENT', 'BOUNDARY', 'TEXT', 'MTEXT', 'BLOCK', 'INSERT',
  // Modify (18)
  'MOVE', 'COPY', 'ROTATE', 'SCALE', 'MIRROR', 'OFFSET', 'TRIM', 'EXTEND', 'FILLET',
  'CHAMFER', 'STRETCH', 'BREAK', 'JOIN', 'EXPLODE', 'ARRAY', 'ALIGN', 'LENGTHEN', 'ERASE',
  // Dimension & Annotation (22)
  'DIMLINEAR', 'DIMALIGNED', 'DIMANGULAR', 'DIMRADIUS', 'DIMDIAMETER', 'DIMARC',
  'DIMCONTINUE', 'DIMBASELINE', 'DIMORDINATE', 'LEADER', 'MLEADER', 'DIMSTYLE',
  'TABLE', 'REVCLOUD', 'WIPEOUT', 'CENTERMARK', 'CENTERLINE',
  'TEXTEDIT', 'ADD_LEADER', 'REMOVE_LEADER', 'MLEADER_ALIGN', 'MLEADER_COLLECT',
  'STYLE', 'MLEADERSTYLE', 'CANNOSCALE', 'HATCHEDIT', 'TABLEEDIT',
  // View / Navigation / Viewports (26)
  'PAN', 'ZOOM_EXTENTS', 'ZOOM_WINDOW', 'ZOOM_IN', 'ZOOM_OUT',
  'VIEW', 'VIEW_PREV', 'VIEW_NEXT', 'MVIEW', 'VPORTS', 'MSPACE', 'PSPACE', 'VISUALSTYLES',
  'REDRAW', 'REGEN', 'REGENALL', 'STEERINGWHEELS', 'SHOWMOTION', 'CAMERA', 'WALK', 'FLY',
  'HIDE', 'RENDER', 'ANIPATH', 'UCSICON', 'CLEANSCREEN',
  // Blocks / Refs / Layers / Properties / Groups (26)
  'BEDIT', 'WBLOCK', 'ATTDEF', 'EATTEDIT', 'XREF', 'ATTACH',
  'DWGATTACH', 'DWFATTACH', 'DGNATTACH', 'PDFATTACH', 'IMAGEATTACH', 'FIELD',
  '3DSIN', 'ACISIN', 'DXBIN', 'WMFIN', 'INSERTOBJ', 'HYPERLINK',
  'LAYER', 'LAYERSTATE', 'LAYISO', 'LAYUNISO', 'LAYFRZ', 'LAYOFF', 'LAYON', 'LAYTHW',
  'LAYLCK', 'LAYULK', 'LAYMCUR', 'LAYCUR', 'LAYERP',
  'LTYPE', 'LWEIGHT', 'COLOR', 'CETRANSPARENCY', 'SCALELISTEDIT', 'TABLESTYLE',
  'PLOTSTYLE', 'DDPTYPE', 'MLSTYLE', 'THICKNESS', 'LIMITS', 'RENAME',
  'PROPERTIES', 'MATCHPROP', 'GROUP', 'UNGROUP',
  // Inquiry / Selection / Utilities (23)
  'DIST', 'AREA', 'ID', 'CALIBRATE', 'QSELECT', 'FILTER', 'SELECT', 'SELECTALL', 'DESELECT',
  'SELECTSIMILAR', 'FENCE', 'WPOLYGON', 'CPOLYGON', 'LASSO', 'SCYCLE',
  'INVERTSELECT', 'SELECTPREV', 'ISOLATEOBJECTS', 'HIDEOBJECTS', 'UNISOLATEOBJECTS',
  'PICKFIRST', 'PICKADD', 'FIND', 'OVERKILL',
  // File / Clipboard / Manage (24)
  'NEW', 'OPEN', 'SAVE', 'SAVEAS', 'PRINT', 'UNDO', 'REDO', 'CUT', 'COPY_CLIP',
  'PASTE', 'CUTCLIP', 'CUTBASE', 'COPYCLIP', 'COPYBASE', 'COPYLINK',
  'PASTECLIP', 'PASTEBLOCK', 'PASTEASHYPERLINK', 'PASTEORIG', 'PASTESPEC', 'OLELINKS',
  'PURGE', 'AUDIT', 'OPTIONS', 'UNITS',
  // Markups (5)
  'MARKUP_CALLOUT', 'MARKUP_HIGHLIGHT', 'MARKUP_STAMP', 'MARKUP_FREEHAND', 'MARKUP_TOGGLE',
  // 3D Modeling & Visualization (28)
  'BOX', 'CYLINDER', 'CONE', 'SPHERE', 'PYRAMID', 'WEDGE', 'TORUS', 'HELIX',
  'EXTRUDE', 'PRESSPULL', 'REVOLVE', 'SWEEP', 'LOFT',
  'UNION', 'SUBTRACT', 'INTERSECT', 'SECTIONPLANE', 'SHELL',
  '3DORBIT', '3DMOVE', '3DROTATE', '3DSCALE', '3DARRAY', '3DMIRROR', '3DPLAN',
  'STLOUT', 'OBJOUT', 'VPOINT3D',
  // Layout & Layout Tools
  'PAGESETUP', 'NEWLAYOUT', 'VPCLIP', 'VPLOCK', 'NORTHARROW', 'SCALEBAR', 'LEGEND',
  'VIEWBASE', 'VIEWPROJ', 'VIEWSECTION', 'VIEWDETAIL', 'VIEWUPDATE',
  'UI_DISPLAY_MAPS', 'UI_LAYER_VISIBILITY', 'UI_REFERENCE_SYSTEM', 'UI_AUTO_UPDATE',
  'UI_EDIT_VIEW', 'UI_EDIT_COMPONENTS', 'UI_SYMBOL_SKETCH',
  // UI Workspace & Ribbon helpers
  'UI_MODEL_PAPER', 'UI_FILE_TABS', 'UI_LAYOUT_TABS', 'UI_BG_THEME', 'UI_TOOLBARS',
  'UI_GUIDE', 'UI_HELP', 'UI_EXPLORER', 'UI_DESIGN', 'UI_LAYERS_EYE', 'UI_LAYERS_FREEZE',
  'UI_LAYERS_LOCK', 'UI_COLOR_WHEEL', 'UI_ANNO_ALL', 'UI_CLIPBOARD_BASE', 'UI_IMPORT',
  'UI_EXPORT', 'UI_TEMPLATES', 'UI_DWG_INFO', 'UI_CLEAN_SCREEN', 'UI_CMD_LINE',
  'UI_MODE_2D', 'UI_MODE_3D', 'UI_MODE_SPLIT',
  'WSSAVE', 'WSSETTINGS', 'CUI',
  // Tools Menu Commands (36)
  'SPELL', 'DRAWORDER', 'UPDATEFIELD', 'REFEDIT',
  'DATAEXTRACTION', 'DATALINK', 'DATALINKUPDATE',
  'ACTRECORD', 'ACTSTOP', 'ACTPLAY',
  'APPLOAD', 'SCRIPT', 'VBARUN', 'VBAIDE', 'VLISP',
  'IMAGEADJUST', 'IMAGEQUALITY', 'IMAGEFRAME',
  'UCS', 'UCSMAN', 'GEOGRAPHICLOCATION',
  'STANDARDS', 'CHECKSTANDARDS', 'LAYTRANS',
  'LAYOUTWIZARD', 'DSETTINGS', 'TABLET',
  'LIST', 'MASSPROP', 'TIME', 'STATUS', 'SETVAR',
  'MEASURERADIUS', 'MEASUREANGLE', 'QUICKCALC', 'ALIASEDIT',
  // Extended Draw, Modify, Express, Dimension, Parametric, Civil, Output & Cloud
  'DONUT', 'DIVIDE', 'MEASURE', 'REGION', '3DPOLY', 'SOLID',
  'PEDIT', 'SPLINEDIT', 'ARRAYPATH', 'ARRAYPOLAR', 'BLEND', 'BREAKATPOINT',
  'CHSPACE', 'REVERSE', 'SETBYLAYER', 'BURST', 'BREAKLINE', 'ARCTEXT',
  'TXTEXP', 'FLATTEN', 'TCOUNT',
  'DIMJOGGED', 'TOLERANCE', 'DIMBREAK', 'DIMSPACE', 'DIMEDIT_OBLIQUE', 'DIMINSPECT',
  'PARAMETERS', 'GCCOINCIDENT', 'GCPARALLEL', 'GCPERPENDICULAR', 'GCTANGENT',
  'GCCONCENTRIC', 'GCSYMMETRIC', 'GCEQUAL', 'GCFIX', 'GCHORIZONTAL',
  'GCVERTICAL', 'GCAUTOCONSTRAIN', 'DCLINEAR', 'DCALIGNED', 'DCRADIUS',
  'DCANGULAR', 'DELCON',
  'COGOIMPORT', 'CIVILALIGNMENT', 'CIVILPROFILE', 'TIN_SURFACE', 'CORRIDOR_3D', 'SAMPLE_WORLD3D', 'WORKSPACE_WORLD3D', 'PUBLISH', 'CLOUDSYNC',
] as const;

const ICON_SET = new Set<string>(UNIVERSAL_CAD_ICON_IDS);

export function hasCadToolIcon(command: string): boolean {
  return ICON_SET.has(command);
}

export const CadToolIcon: React.FC<{
  command: CadCommandId | string;
  size?: number;
  className?: string;
}> = ({ command, size = 18, className }) => {
  const s = size;
  const p = {
    width: s,
    height: s,
    viewBox: '0 0 24 24',
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: className ? `shrink-0 ${className}` : 'shrink-0',
    'aria-hidden': true as const,
  };

  switch (command) {
    // --- DRAW TOOLBAR (18) ---
    case 'LINE':
      return (
        <svg {...p}>
          <line x1="4" y1="20" x2="20" y2="4" stroke="#e2e8f0" strokeWidth="1.8" />
          <rect x="2.5" y="18.5" width="3" height="3" fill="#38bdf8" />
          <rect x="18.5" y="2.5" width="3" height="3" fill="#38bdf8" />
        </svg>
      );
    case 'PLINE':
      return (
        <svg {...p}>
          <polyline points="3,18 9,7 15,15 21,5" stroke="#e2e8f0" strokeWidth="1.8" />
          <rect x="2" y="17" width="2.5" height="2.5" fill="#38bdf8" />
          <rect x="7.8" y="5.8" width="2.5" height="2.5" fill="#38bdf8" />
          <rect x="13.8" y="13.8" width="2.5" height="2.5" fill="#38bdf8" />
          <rect x="19.8" y="3.8" width="2.5" height="2.5" fill="#38bdf8" />
        </svg>
      );
    case 'XLINE':
      return (
        <svg {...p}>
          <line x1="2" y1="22" x2="22" y2="2" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="3 2" />
          <circle cx="12" cy="12" r="2.3" fill="#f59e0b" />
        </svg>
      );
    case 'RAY':
      return (
        <svg {...p}>
          <line x1="5" y1="19" x2="21" y2="3" stroke="#e2e8f0" strokeWidth="1.7" />
          <polyline points="16,3 21,3 21,8" stroke="#38bdf8" strokeWidth="1.7" />
          <circle cx="5" cy="19" r="2.3" fill="#f59e0b" />
        </svg>
      );
    case 'MLINE':
      return (
        <svg {...p}>
          <polyline points="3,17 10,6 21,6" stroke="#e2e8f0" strokeWidth="1.5" />
          <polyline points="6,20 12,10 21,10" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'CIRCLE':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="12" y1="12" x2="17.5" y2="6.5" stroke="#38bdf8" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="1.8" fill="#f59e0b" />
        </svg>
      );
    case 'ARC':
      return (
        <svg {...p}>
          <path d="M5 18 A10 10 0 0 1 19 6" stroke="#e2e8f0" strokeWidth="1.8" />
          <rect x="3.5" y="16.5" width="3" height="3" fill="#38bdf8" />
          <rect x="17.5" y="4.5" width="3" height="3" fill="#38bdf8" />
          <circle cx="15" cy="17" r="1.6" fill="#f59e0b" />
        </svg>
      );
    case 'ELLIPSE':
      return (
        <svg {...p}>
          <ellipse cx="12" cy="12" rx="9" ry="5.5" transform="rotate(-20 12 12)" stroke="#e2e8f0" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="1.5" fill="#38bdf8" />
        </svg>
      );
    case 'RECTANG':
      return (
        <svg {...p}>
          <rect x="4" y="6" width="16" height="12" stroke="#e2e8f0" strokeWidth="1.8" />
          <rect x="2.5" y="16.5" width="3" height="3" fill="#38bdf8" />
          <rect x="18.5" y="4.5" width="3" height="3" fill="#38bdf8" />
        </svg>
      );
    case 'POLYGON':
      return (
        <svg {...p}>
          <polygon points="12,3 20,8 17,19 7,19 4,8" stroke="#e2e8f0" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="1.5" fill="#38bdf8" />
        </svg>
      );
    case 'SPLINE':
      return (
        <svg {...p}>
          <path d="M3 18 C6 4, 18 20, 21 6" stroke="#e2e8f0" strokeWidth="1.8" />
          <circle cx="6" cy="8" r="1.6" fill="#38bdf8" />
          <circle cx="18" cy="16" r="1.6" fill="#38bdf8" />
        </svg>
      );
    case 'POINT':
      return (
        <svg {...p}>
          <line x1="12" y1="5" x2="12" y2="19" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="5" y1="12" x2="19" y2="12" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'HATCH':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#e2e8f0" strokeWidth="1.6" />
          <line x1="4" y1="10" x2="10" y2="4" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="4" y1="16" x2="16" y2="4" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="6" y1="20" x2="20" y2="6" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="12" y1="20" x2="20" y2="12" stroke="#38bdf8" strokeWidth="1.3" />
        </svg>
      );
    case 'BOUNDARY':
      return (
        <svg {...p}>
          <polygon points="4,6 14,4 20,12 15,20 5,17" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'TEXT':
      return (
        <svg {...p}>
          <path d="M5 6H19M12 6V19M9 19H15" stroke="#e2e8f0" strokeWidth="2" />
        </svg>
      );
    case 'MTEXT':
      return (
        <svg {...p}>
          <path d="M4 6H13M8.5 6V17" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="14" y1="9" x2="20" y2="9" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="14" y1="13" x2="20" y2="13" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="14" y1="17" x2="18" y2="17" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'BLOCK':
      return (
        <svg {...p}>
          <rect x="4" y="9" width="10" height="10" stroke="#e2e8f0" strokeWidth="1.6" />
          <circle cx="15" cy="9" r="5" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="4" cy="19" r="1.8" fill="#f59e0b" />
        </svg>
      );
    case 'INSERT':
      return (
        <svg {...p}>
          <rect x="4" y="10" width="11" height="10" stroke="#38bdf8" strokeWidth="1.6" />
          <path d="M12 3V11M9 8L12 11L15 8" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );

    // --- MODIFY TOOLBAR (18) ---
    case 'MOVE':
      return (
        <svg {...p}>
          <path d="M12 3V21M3 12H21" stroke="#38bdf8" strokeWidth="1.6" />
          <polyline points="9,6 12,3 15,6" stroke="#e2e8f0" strokeWidth="1.6" />
          <polyline points="9,18 12,21 15,18" stroke="#e2e8f0" strokeWidth="1.6" />
          <polyline points="6,9 3,12 6,15" stroke="#e2e8f0" strokeWidth="1.6" />
          <polyline points="18,9 21,12 18,15" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'COPY':
      return (
        <svg {...p}>
          <circle cx="8" cy="15" r="4.5" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 2" />
          <circle cx="15" cy="9" r="4.5" stroke="#38bdf8" strokeWidth="1.7" />
        </svg>
      );
    case 'ROTATE':
      return (
        <svg {...p}>
          <path d="M19 12A7 7 0 1 1 12 5" stroke="#38bdf8" strokeWidth="1.8" />
          <polyline points="10,2 14,5 10,8" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );
    case 'SCALE':
      return (
        <svg {...p}>
          <rect x="4" y="12" width="8" height="8" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 2" />
          <rect x="4" y="4" width="16" height="16" stroke="#38bdf8" strokeWidth="1.7" />
          <path d="M12 12L18 6M15 6H18V9" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'MIRROR':
      return (
        <svg {...p}>
          <line x1="12" y1="3" x2="12" y2="21" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="2 2" />
          <polygon points="4,17 9,7 9,17" stroke="#94a3b8" strokeWidth="1.6" />
          <polygon points="20,17 15,7 15,17" stroke="#38bdf8" strokeWidth="1.7" />
        </svg>
      );
    case 'OFFSET':
      return (
        <svg {...p}>
          <path d="M4 18C4 10 10 4 18 4" stroke="#94a3b8" strokeWidth="1.6" />
          <path d="M9 19C9 13 13 9 19 9" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      );
    case 'TRIM':
      return (
        <svg {...p}>
          <line x1="4" y1="4" x2="20" y2="20" stroke="#e2e8f0" strokeWidth="1.7" />
          <line x1="4" y1="18" x2="12" y2="10" stroke="#38bdf8" strokeWidth="1.8" />
          <line x1="14" y1="8" x2="20" y2="2" stroke="#ef4444" strokeWidth="1.5" strokeDasharray="2 2" />
        </svg>
      );
    case 'EXTEND':
      return (
        <svg {...p}>
          <line x1="18" y1="4" x2="18" y2="20" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="4" y1="12" x2="12" y2="12" stroke="#38bdf8" strokeWidth="1.8" />
          <line x1="12" y1="12" x2="18" y2="12" stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="2 2" />
        </svg>
      );
    case 'FILLET':
      return (
        <svg {...p}>
          <path d="M5 19V11A6 6 0 0 1 11 5H19" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M5 11V5H11" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );
    case 'CHAMFER':
      return (
        <svg {...p}>
          <polyline points="5,19 5,11 11,5 19,5" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M5 11V5H11" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );
    case 'STRETCH':
      return (
        <svg {...p}>
          <rect x="4" y="6" width="9" height="12" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 2" />
          <polyline points="13,6 19,6 19,18 13,18" stroke="#38bdf8" strokeWidth="1.7" />
          <path d="M11 12H17M15 10L17 12L15 14" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'BREAK':
      return (
        <svg {...p}>
          <line x1="3" y1="18" x2="9" y2="13" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="15" y1="9" x2="21" y2="4" stroke="#e2e8f0" strokeWidth="1.8" />
          <rect x="10.5" y="9.5" width="3" height="3" fill="#ef4444" />
        </svg>
      );
    case 'JOIN':
      return (
        <svg {...p}>
          <line x1="3" y1="12" x2="10" y2="12" stroke="#38bdf8" strokeWidth="1.8" />
          <line x1="14" y1="12" x2="21" y2="12" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M12 7V17" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'EXPLODE':
      return (
        <svg {...p}>
          <rect x="6" y="6" width="12" height="12" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="2 2" />
          <line x1="4" y1="4" x2="8" y2="8" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="20" y1="4" x2="16" y2="8" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="4" y1="20" x2="8" y2="16" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="20" y1="20" x2="16" y2="16" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'ARRAY':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="6" height="6" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="14" y="4" width="6" height="6" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="4" y="14" width="6" height="6" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="14" y="14" width="6" height="6" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'ALIGN':
      return (
        <svg {...p}>
          <line x1="4" y1="18" x2="10" y2="6" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="14" y1="18" x2="20" y2="6" stroke="#38bdf8" strokeWidth="1.7" />
          <path d="M8 10L16 10" stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="2 2" />
        </svg>
      );
    case 'LENGTHEN':
      return (
        <svg {...p}>
          <line x1="4" y1="16" x2="14" y2="8" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="14" y1="8" x2="20" y2="4" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="2 2" />
        </svg>
      );
    case 'ERASE':
      return (
        <svg {...p}>
          <path d="M6 19L15 5L20 9L11 19H6Z" stroke="#ef4444" strokeWidth="1.7" fill="rgba(239,68,68,0.18)" />
          <line x1="4" y1="19" x2="20" y2="19" stroke="#e2e8f0" strokeWidth="1.5" />
        </svg>
      );

    // --- DIMENSION & ANNOTATION ---
    case 'DIMLINEAR':
      return (
        <svg {...p}>
          <line x1="5" y1="19" x2="5" y2="6" stroke="#94a3b8" strokeWidth="1.3" />
          <line x1="19" y1="19" x2="19" y2="6" stroke="#94a3b8" strokeWidth="1.3" />
          <line x1="5" y1="9" x2="19" y2="9" stroke="#22d3ee" strokeWidth="1.7" />
          <polyline points="8,7 5,9 8,11" stroke="#22d3ee" strokeWidth="1.4" />
          <polyline points="16,7 19,9 16,11" stroke="#22d3ee" strokeWidth="1.4" />
        </svg>
      );
    case 'DIMALIGNED':
      return (
        <svg {...p}>
          <line x1="4" y1="15" x2="15" y2="4" stroke="#22d3ee" strokeWidth="1.7" />
          <line x1="8" y1="19" x2="19" y2="8" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="4" y1="15" x2="8" y2="19" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="15" y1="4" x2="19" y2="8" stroke="#94a3b8" strokeWidth="1.2" />
        </svg>
      );
    case 'DIMANGULAR':
      return (
        <svg {...p}>
          <line x1="4" y1="19" x2="20" y2="19" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="4" y1="19" x2="17" y2="5" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M14 19 A10 10 0 0 0 11 12" stroke="#22d3ee" strokeWidth="1.7" />
        </svg>
      );
    case 'DIMRADIUS':
      return (
        <svg {...p}>
          <path d="M5 17 A9 9 0 0 1 19 8" stroke="#e2e8f0" strokeWidth="1.6" />
          <line x1="12" y1="16" x2="18" y2="9" stroke="#22d3ee" strokeWidth="1.7" />
          <circle cx="12" cy="16" r="1.5" fill="#f59e0b" />
        </svg>
      );
    case 'DIMDIAMETER':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" stroke="#e2e8f0" strokeWidth="1.6" />
          <line x1="6" y1="18" x2="18" y2="6" stroke="#22d3ee" strokeWidth="1.7" />
        </svg>
      );
    case 'DIMARC':
      return (
        <svg {...p}>
          <path d="M4 16 A10 10 0 0 1 20 16" stroke="#e2e8f0" strokeWidth="1.6" />
          <path d="M6 10 A12 12 0 0 1 18 10" stroke="#22d3ee" strokeWidth="1.6" />
        </svg>
      );
    case 'DIMCONTINUE':
      return (
        <svg {...p}>
          <line x1="3" y1="9" x2="12" y2="9" stroke="#94a3b8" strokeWidth="1.6" />
          <line x1="12" y1="9" x2="21" y2="9" stroke="#22d3ee" strokeWidth="1.8" />
          <line x1="3" y1="6" x2="3" y2="17" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="12" y1="6" x2="12" y2="17" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="21" y1="6" x2="21" y2="17" stroke="#22d3ee" strokeWidth="1.4" />
        </svg>
      );
    case 'DIMBASELINE':
      return (
        <svg {...p}>
          <line x1="4" y1="5" x2="4" y2="20" stroke="#f59e0b" strokeWidth="1.5" />
          <line x1="4" y1="8" x2="14" y2="8" stroke="#22d3ee" strokeWidth="1.6" />
          <line x1="4" y1="15" x2="20" y2="15" stroke="#22d3ee" strokeWidth="1.6" />
          <line x1="14" y1="6" x2="14" y2="11" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="20" y1="13" x2="20" y2="18" stroke="#94a3b8" strokeWidth="1.2" />
        </svg>
      );
    case 'DIMORDINATE':
      return (
        <svg {...p}>
          <line x1="6" y1="4" x2="6" y2="18" stroke="#22d3ee" strokeWidth="1.7" />
          <line x1="6" y1="18" x2="19" y2="18" stroke="#94a3b8" strokeWidth="1.4" />
          <circle cx="6" cy="18" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'LEADER':
      return (
        <svg {...p}>
          <polyline points="4,18 11,7 20,7" stroke="#22d3ee" strokeWidth="1.7" />
          <polyline points="4,13 4,18 9,17" stroke="#22d3ee" strokeWidth="1.5" />
        </svg>
      );
    case 'MLEADER':
      return (
        <svg {...p}>
          <polyline points="4,18 10,8 17,8" stroke="#22d3ee" strokeWidth="1.7" />
          <text x="15" y="16" fill="#e2e8f0" fontSize="9" fontWeight="bold">A</text>
        </svg>
      );
    case 'ADD_LEADER':
      return (
        <svg {...p}>
          <polyline points="4,18 10,7 19,7" stroke="#22d3ee" strokeWidth="1.6" />
          <line x1="6" y1="19" x2="12" y2="10" stroke="#4ade80" strokeWidth="1.6" strokeDasharray="2 1.5" />
          <path d="M16 14V20M13 17H19" stroke="#4ade80" strokeWidth="1.8" />
        </svg>
      );
    case 'REMOVE_LEADER':
      return (
        <svg {...p}>
          <polyline points="4,18 10,7 19,7" stroke="#22d3ee" strokeWidth="1.6" />
          <line x1="6" y1="19" x2="12" y2="10" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="2 1.5" />
          <path d="M13 17H19" stroke="#ef4444" strokeWidth="1.8" />
        </svg>
      );
    case 'MLEADER_ALIGN':
      return (
        <svg {...p}>
          <line x1="15" y1="3" x2="15" y2="21" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="2 2" />
          <polyline points="4,9 9,7 15,7" stroke="#22d3ee" strokeWidth="1.6" />
          <polyline points="4,17 9,15 15,15" stroke="#22d3ee" strokeWidth="1.6" />
          <rect x="17" y="5" width="4" height="4" fill="#e2e8f0" />
          <rect x="17" y="13" width="4" height="4" fill="#e2e8f0" />
        </svg>
      );
    case 'MLEADER_COLLECT':
      return (
        <svg {...p}>
          <polyline points="4,18 9,11 13,11" stroke="#22d3ee" strokeWidth="1.6" />
          <rect x="13" y="6" width="8" height="4" stroke="#e2e8f0" strokeWidth="1.3" />
          <rect x="13" y="13" width="8" height="4" stroke="#38bdf8" strokeWidth="1.3" />
        </svg>
      );
    case 'DIMSTYLE':
      return (
        <svg {...p}>
          <line x1="4" y1="8" x2="20" y2="8" stroke="#22d3ee" strokeWidth="1.6" />
          <circle cx="15" cy="16" r="3.5" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="4" y1="16" x2="10" y2="16" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'STYLE':
      return (
        <svg {...p}>
          <path d="M4 6H14M9 6V17" stroke="#e2e8f0" strokeWidth="1.8" />
          <circle cx="17.5" cy="16.5" r="3" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M17.5 11.5V13.5M17.5 19.5V21" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'MLEADERSTYLE':
      return (
        <svg {...p}>
          <polyline points="3,17 8,7 16,7" stroke="#22d3ee" strokeWidth="1.7" />
          <circle cx="17" cy="16" r="3.2" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'TEXTEDIT':
      return (
        <svg {...p}>
          <path d="M4 7H14M9 7V18" stroke="#e2e8f0" strokeWidth="1.8" />
          <path d="M14 17L19 12L21 14L16 19H14V17Z" stroke="#38bdf8" strokeWidth="1.4" fill="rgba(56,189,248,0.2)" />
        </svg>
      );
    case 'HATCHEDIT':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="13" height="13" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="4" y1="11" x2="11" y2="4" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="7" y1="17" x2="17" y2="7" stroke="#38bdf8" strokeWidth="1.3" />
          <circle cx="17.5" cy="17.5" r="3" fill="#181c24" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'BHATCH':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="14" height="14" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="3" y1="10" x2="9" y2="4" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="3" y1="16" x2="15" y2="4" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="8" y1="18" x2="17" y2="9" stroke="#38bdf8" strokeWidth="1.3" />
          <rect x="14" y="13" width="7" height="7" rx="1" fill="#181c24" stroke="#f59e0b" strokeWidth="1.4" />
          <path d="M16 16.5H19M17.5 15V18" stroke="#f59e0b" strokeWidth="1.3" />
        </svg>
      );
    case 'GRADIENT':
      return (
        <svg {...p}>
          <defs>
            <linearGradient id="cad_grad_icon" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="55%" stopColor="#2563eb" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.85" />
            </linearGradient>
          </defs>
          <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="url(#cad_grad_icon)" stroke="#e2e8f0" strokeWidth="1.5" />
        </svg>
      );
    case 'TABLEEDIT':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="15" height="14" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="3" y1="9" x2="18" y2="9" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="10" y1="4" x2="10" y2="18" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="17.5" cy="17.5" r="3" fill="#181c24" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'CANNOSCALE':
      return (
        <svg {...p}>
          <polygon points="12,3 17,12 12,21 7,12" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'UI_ANNO_ALL':
      return (
        <svg {...p}>
          <polygon points="9,4 13,11 9,18 5,11" stroke="#38bdf8" strokeWidth="1.5" />
          <polygon points="15,6 19,13 15,20 11,13" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'TABLE':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="16" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="3" y="4" width="18" height="4.5" fill="rgba(56,189,248,0.28)" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="3" y1="12.5" x2="21" y2="12.5" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="3" y1="16.2" x2="21" y2="16.2" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="9" y1="4" x2="9" y2="20" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="15" y1="4" x2="15" y2="20" stroke="#94a3b8" strokeWidth="1.2" />
        </svg>
      );
    case 'REVCLOUD':
      return (
        <svg {...p}>
          <path
            d="M7 17.5a3.5 3.5 0 0 1-.8-6.9 4.5 4.5 0 0 1 8.4-1.5 3.8 3.8 0 0 1 3.7 3.7 3.2 3.2 0 0 1-1.3 4.7H7Z"
            stroke="#e2e8f0"
            strokeWidth="1.6"
          />
        </svg>
      );
    case 'WIPEOUT':
      return (
        <svg {...p}>
          <path d="M4 18L18 4M4 12L12 4M10 20L20 10" stroke="#38bdf8" strokeWidth="1.3" />
          <rect x="5" y="7" width="14" height="10" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'CENTERMARK':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="12" y1="2.5" x2="12" y2="21.5" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'CENTERLINE':
      return (
        <svg {...p}>
          <line x1="4" y1="7" x2="20" y2="7" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="4" y1="17" x2="20" y2="17" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 2 1.5 2" />
        </svg>
      );
    case 'MATCHPROP':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="9" height="11" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M12 12L18 18M15 10L20 15L16 19L11 14Z" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.2" />
        </svg>
      );
    case 'OVERKILL':
      return (
        <svg {...p}>
          <line x1="4" y1="18" x2="19" y2="5" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 2" />
          <line x1="5" y1="19" x2="20" y2="6" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M6 6L11 11M11 6L6 11" stroke="#ef4444" strokeWidth="1.6" />
        </svg>
      );
    case 'CALIBRATE':
      return (
        <svg {...p}>
          <line x1="4" y1="16" x2="20" y2="16" stroke="#e2e8f0" strokeWidth="1.7" />
          <line x1="4" y1="12" x2="4" y2="20" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="20" y1="12" x2="20" y2="20" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M7 9H17M9 7L7 9L9 11M15 7L17 9L15 11" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );

    // --- VIEW / NAVIGATION / VIEWPORTS ---
    case 'PAN':
      return (
        <svg {...p}>
          <path d="M12 4V13M9 6V12M15 7V13M18 10V15C18 18 15.5 20 12 20C9 20 7 18 6 15L4.5 11.5C4 10.5 5.5 9.8 6.5 10.8L8.5 13V6" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'ZOOM_EXTENTS':
      return (
        <svg {...p}>
          <path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" stroke="#38bdf8" strokeWidth="1.7" />
          <rect x="8" y="8" width="8" height="8" stroke="#e2e8f0" strokeWidth="1.5" />
        </svg>
      );
    case 'ZOOM_WINDOW':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="12" height="10" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="2.5 1.5" />
          <circle cx="14" cy="14" r="4.5" stroke="#e2e8f0" strokeWidth="1.6" />
          <line x1="17.5" y1="17.5" x2="21" y2="21" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );
    case 'ZOOM_IN':
      return (
        <svg {...p}>
          <circle cx="10.5" cy="10.5" r="6.5" stroke="#38bdf8" strokeWidth="1.7" />
          <line x1="15.5" y1="15.5" x2="20.5" y2="20.5" stroke="#e2e8f0" strokeWidth="1.9" />
          <path d="M10.5 7.5V13.5M7.5 10.5H13.5" stroke="#4ade80" strokeWidth="1.6" />
        </svg>
      );
    case 'ZOOM_OUT':
      return (
        <svg {...p}>
          <circle cx="10.5" cy="10.5" r="6.5" stroke="#38bdf8" strokeWidth="1.7" />
          <line x1="15.5" y1="15.5" x2="20.5" y2="20.5" stroke="#e2e8f0" strokeWidth="1.9" />
          <line x1="7.5" y1="10.5" x2="13.5" y2="10.5" stroke="#f59e0b" strokeWidth="1.7" />
        </svg>
      );
    case 'VIEW':
      return (
        <svg {...p}>
          <path d="M4 5H20V19H4Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M7 9H17M7 13H13" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="16.5" cy="14.5" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'VIEW_PREV':
      return (
        <svg {...p}>
          <path d="M10 7L5 12L10 17" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M5 12H16A4 4 0 0 1 16 20H12" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'VIEW_NEXT':
      return (
        <svg {...p}>
          <path d="M14 7L19 12L14 17" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M19 12H8A4 4 0 0 0 8 20H12" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'MVIEW':
    case 'VPORTS':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="16" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="5.5" y="6.5" width="6" height="11" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.14)" />
          <rect x="13.5" y="6.5" width="5" height="5" stroke="#f59e0b" strokeWidth="1.4" />
          <rect x="13.5" y="13.5" width="5" height="4" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'MSPACE':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="16" stroke="#38bdf8" strokeWidth="1.8" />
          <polygon points="8,16 12,8 16,16" stroke="#f59e0b" strokeWidth="1.5" fill="rgba(245,158,11,0.2)" />
        </svg>
      );
    case 'PSPACE':
      return (
        <svg {...p}>
          <rect x="4" y="3" width="16" height="18" stroke="#e2e8f0" strokeWidth="1.6" />
          <rect x="7" y="7" width="10" height="8" stroke="#38bdf8" strokeWidth="1.3" strokeDasharray="2 1.5" />
          <line x1="7" y1="18" x2="17" y2="18" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'VISUALSTYLES':
      return (
        <svg {...p}>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="12,3 20,7.5 12,12 4,7.5" fill="rgba(56,189,248,0.35)" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="12" y1="12" x2="12" y2="21" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'REDRAW':
      return (
        <svg {...p}>
          <path d="M16 4L19 7L12 14L9 11Z" stroke="#f59e0b" strokeWidth="1.5" fill="rgba(245,158,11,0.2)" />
          <path d="M9 11L4.5 17.5C6.5 19.5 9.5 19.5 12.5 17L12 14" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="15" y1="19" x2="20.5" y2="19" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'REGEN':
    case 'REGENALL':
      return (
        <svg {...p}>
          <path d="M19 10A7 7 0 1 0 17.5 16.5" stroke="#38bdf8" strokeWidth="1.8" />
          <polyline points="15.5,6.5 19.5,10 15.5,11.5" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'STEERINGWHEELS':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.2" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="3.4" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="12" y1="3.8" x2="12" y2="8.6" stroke="#f59e0b" strokeWidth="1.4" />
          <line x1="12" y1="15.4" x2="12" y2="20.2" stroke="#f59e0b" strokeWidth="1.4" />
          <line x1="3.8" y1="12" x2="8.6" y2="12" stroke="#f59e0b" strokeWidth="1.4" />
          <line x1="15.4" y1="12" x2="20.2" y2="12" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'SHOWMOTION':
      return (
        <svg {...p}>
          <rect x="3" y="6" width="8" height="12" rx="1" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.16)" />
          <rect x="8.5" y="4.5" width="8" height="12" rx="1" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="14" y="7" width="7" height="11" rx="1" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'CAMERA':
      return (
        <svg {...p}>
          <rect x="3" y="8" width="12.5" height="9" rx="1.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="15.5,11 21,8.5 21,16.5 15.5,14" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.2)" />
          <circle cx="8" cy="5.5" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'WALK':
    case 'FLY':
      return (
        <svg {...p}>
          <circle cx="12" cy="5.5" r="2" stroke="#f59e0b" strokeWidth="1.5" />
          <path d="M12 8V14M12 10L8.5 12.5M12 10L15.5 12.5M12 14L9 19.5M12 14L15 19.5" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'HIDE':
      return (
        <svg {...p}>
          <polygon points="12,3.5 19.5,7.5 19.5,16.5 12,20.5 4.5,16.5 4.5,7.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <polyline points="4.5,7.5 12,11.5 19.5,7.5" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="12" y1="11.5" x2="12" y2="20.5" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'RENDER':
      return (
        <svg {...p}>
          <path d="M5 17C5 13 8.5 10.5 12 10.5C15.5 10.5 19 13 19 17H5Z" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.22)" />
          <path d="M16 5.5L17 8L19.5 9L17 10L16 12.5L15 10L12.5 9L15 8Z" fill="#f59e0b" />
        </svg>
      );
    case 'ANIPATH':
      return (
        <svg {...p}>
          <rect x="3" y="5" width="18" height="14" rx="1.2" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="7" y1="5" x2="7" y2="19" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="17" y1="5" x2="17" y2="19" stroke="#94a3b8" strokeWidth="1.2" />
          <polygon points="10.5,9 15.5,12 10.5,15" fill="#38bdf8" />
        </svg>
      );
    case 'UCSICON':
      return (
        <svg {...p}>
          <polyline points="6,4 6,18 20,18" stroke="#e2e8f0" strokeWidth="1.7" />
          <polyline points="4,7 6,4 8,7" stroke="#22c55e" strokeWidth="1.5" />
          <polyline points="17,16 20,18 17,20" stroke="#ef4444" strokeWidth="1.5" />
          <rect x="4.5" y="16.5" width="3" height="3" stroke="#38bdf8" strokeWidth="1.3" />
        </svg>
      );
    case 'CLEANSCREEN':
      return (
        <svg {...p}>
          <path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" stroke="#38bdf8" strokeWidth="1.8" />
          <rect x="7" y="7" width="10" height="10" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );

    // --- BLOCKS / XREFS / LAYERS / PROPERTIES / GROUPS ---
    case 'BEDIT':
      return (
        <svg {...p}>
          <rect x="3" y="8" width="9" height="9" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx="11" cy="8" r="4" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M13 18L19 12L21 14L15 20H13V18Z" fill="#f59e0b" />
        </svg>
      );
    case 'WBLOCK':
      return (
        <svg {...p}>
          <rect x="4" y="10" width="10" height="10" stroke="#e2e8f0" strokeWidth="1.6" />
          <path d="M14 10V4M11 7L14 4L17 7" stroke="#38bdf8" strokeWidth="1.7" />
        </svg>
      );
    case 'ATTDEF':
      return (
        <svg {...p}>
          <path d="M4 11L11 4H19V12L12 19L4 11Z" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="15" cy="8" r="1.6" fill="#f59e0b" />
        </svg>
      );
    case 'EATTEDIT':
      return (
        <svg {...p}>
          <path d="M4 11L10 5H17V12L11 18L4 11Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M14 18L19 13L21 15L16 20H14V18Z" stroke="#38bdf8" strokeWidth="1.4" fill="rgba(56,189,248,0.25)" />
        </svg>
      );
    case 'XREF':
    case 'ATTACH':
      return (
        <svg {...p}>
          <path d="M10 13.5A4 4 0 0 0 15.7 13.5L18.5 10.7A4 4 0 0 0 12.8 5L11.2 6.6" stroke="#38bdf8" strokeWidth="1.7" />
          <path d="M14 10.5A4 4 0 0 0 8.3 10.5L5.5 13.3A4 4 0 0 0 11.2 19L12.8 17.4" stroke="#e2e8f0" strokeWidth="1.7" />
        </svg>
      );
    case 'DWGATTACH':
      return (
        <svg {...p}>
          <path d="M5 4H14L19 9V20H5V4Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <polyline points="14,4 14,9 19,9" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="7" y="12" width="10" height="5" rx="0.8" fill="#0284c7" />
          <path d="M9 14.5H15" stroke="#ffffff" strokeWidth="1.3" />
        </svg>
      );
    case 'DWFATTACH':
    case 'DGNATTACH':
      return (
        <svg {...p}>
          <path d="M5 4H14L19 9V20H5V4Z" stroke="#94a3b8" strokeWidth="1.5" />
          <polyline points="14,4 14,9 19,9" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="7" y="12" width="10" height="5" rx="0.8" fill={command === 'DWFATTACH' ? '#2563eb' : '#16a34a'} />
          <circle cx="12" cy="14.5" r="1.4" fill="#ffffff" />
        </svg>
      );
    case 'PDFATTACH':
      return (
        <svg {...p}>
          <path d="M5 4H14L19 9V20H5V4Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <polyline points="14,4 14,9 19,9" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="6.5" y="12" width="11" height="5.5" rx="0.8" fill="#dc2626" />
          <path d="M9 15.5V13.5H10.5M12.5 15.5V13.5H14M15.5 13.5H16.5" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      );
    case 'IMAGEATTACH':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="1.2" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx="8.5" cy="9.5" r="1.7" fill="#f59e0b" />
          <polyline points="4.5,18 9.5,12.5 13,15.5 16,12 19.5,18" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.22)" />
        </svg>
      );
    case 'FIELD':
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="17" height="14" rx="1.2" stroke="#94a3b8" strokeWidth="1.4" fill="rgba(148,163,184,0.18)" />
          <path d="M7.5 15.5V9.5C7.5 8.5 8.2 8 9.2 8H10.5M7 11.5H10" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M13 10.5L17 15.5M17 10.5L13 15.5" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case '3DSIN':
      return (
        <svg {...p}>
          <polygon points="12,3.5 20,7.8 20,16.2 12,20.5 4,16.2 4,7.8" stroke="#f59e0b" strokeWidth="1.5" fill="rgba(245,158,11,0.16)" />
          <polyline points="4,7.8 12,12 20,7.8" stroke="#f59e0b" strokeWidth="1.4" />
          <line x1="12" y1="12" x2="12" y2="20.5" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'ACISIN':
      return (
        <svg {...p}>
          <path d="M5 10L12 5L19 10V16.5L12 20.5L5 16.5V10Z" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.2)" />
          <line x1="5" y1="10" x2="19" y2="16.5" stroke="#e2e8f0" strokeWidth="1.2" />
        </svg>
      );
    case 'DXBIN':
      return (
        <svg {...p}>
          <rect x="4" y="4.5" width="16" height="15" rx="1" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M7.5 9H11M7.5 12H16.5M7.5 15H13.5" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="13" y="7.5" width="3.5" height="3" fill="#f59e0b" />
        </svg>
      );
    case 'WMFIN':
      return (
        <svg {...p}>
          <rect x="4" y="4.5" width="16" height="15" rx="1" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="7,16 10.5,8.5 14,14 16.5,11 18.5,16" stroke="#4ade80" strokeWidth="1.4" fill="rgba(74,222,128,0.22)" />
        </svg>
      );
    case 'INSERTOBJ':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="11" height="11" stroke="#e2e8f0" strokeWidth="1.5" fill="rgba(226,232,240,0.12)" />
          <circle cx="15" cy="14" r="5" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.2)" />
        </svg>
      );
    case 'HYPERLINK':
      return (
        <svg {...p}>
          <circle cx="10.5" cy="11" r="6.5" stroke="#38bdf8" strokeWidth="1.5" />
          <ellipse cx="10.5" cy="11" rx="2.8" ry="6.5" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="4" y1="11" x2="17" y2="11" stroke="#38bdf8" strokeWidth="1.2" />
          <path d="M13.5 17.5L16.5 14.5A2.2 2.2 0 0 1 19.6 17.6L16.6 20.6A2.2 2.2 0 0 1 13.5 17.5Z" stroke="#f59e0b" strokeWidth="1.5" fill="#141820" />
        </svg>
      );
    case 'LAYER':
      return (
        <svg {...p}>
          <polygon points="12,4 21,8.5 12,13 3,8.5" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.2)" />
          <polyline points="3,12.5 12,17 21,12.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <polyline points="3,16.5 12,21 21,16.5" stroke="#94a3b8" strokeWidth="1.5" />
        </svg>
      );
    case 'LAYERSTATE':
      return (
        <svg {...p}>
          <polygon points="12,4 20,8 12,12 4,8" stroke="#f59e0b" strokeWidth="1.6" fill="rgba(245,158,11,0.18)" />
          <polyline points="4,12.5 12,16.5 20,12.5" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="15" y="15" width="6" height="6" rx="1" fill="#181c24" stroke="#4ade80" strokeWidth="1.4" />
        </svg>
      );
    case 'LTYPE':
      return (
        <svg {...p}>
          <line x1="3" y1="6" x2="21" y2="6" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#38bdf8" strokeWidth="1.8" strokeDasharray="4 2.5" />
          <line x1="3" y1="18" x2="21" y2="18" stroke="#f59e0b" strokeWidth="1.8" strokeDasharray="5 2 1.5 2" />
        </svg>
      );
    case 'LWEIGHT':
      return (
        <svg {...p}>
          <line x1="3" y1="6" x2="21" y2="6" stroke="#94a3b8" strokeWidth="1" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#e2e8f0" strokeWidth="2.2" />
          <line x1="3" y1="18" x2="21" y2="18" stroke="#38bdf8" strokeWidth="3.6" />
        </svg>
      );
    case 'PROPERTIES':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" rx="1.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="7" y1="9" x2="17" y2="9" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="7" y1="13" x2="17" y2="13" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="14" cy="9" r="1.6" fill="#f59e0b" />
          <circle cx="10" cy="13" r="1.6" fill="#38bdf8" />
          <line x1="7" y1="17" x2="14" y2="17" stroke="#94a3b8" strokeWidth="1.5" />
        </svg>
      );
    case 'GROUP':
      return (
        <svg {...p}>
          <rect x="3" y="3" width="18" height="18" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="2.5 2" />
          <circle cx="9" cy="10" r="3" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="12" y="12" width="6" height="6" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'UNGROUP':
      return (
        <svg {...p}>
          <circle cx="8" cy="8" r="3.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="12" y="12" width="7" height="7" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="16" y1="5" x2="20" y2="9" stroke="#ef4444" strokeWidth="1.6" />
          <line x1="20" y1="5" x2="16" y2="9" stroke="#ef4444" strokeWidth="1.6" />
        </svg>
      );

    // --- INQUIRY / SELECTION ---
    case 'DIST':
      return (
        <svg {...p}>
          <path d="M4 17L17 4L20 7L7 20Z" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="9" y1="12" x2="11" y2="14" stroke="#f59e0b" strokeWidth="1.4" />
          <line x1="12" y1="9" x2="14" y2="11" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'AREA':
      return (
        <svg {...p}>
          <polygon points="4,6 15,4 20,13 13,20 4,17" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.18)" />
          <line x1="7" y1="13" x2="15" y2="9" stroke="#f59e0b" strokeWidth="1.3" strokeDasharray="2 2" />
        </svg>
      );
    case 'ID':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="12" y1="2.5" x2="12" y2="6.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="12" y1="17.5" x2="12" y2="21.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="2.5" y1="12" x2="6.5" y2="12" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="17.5" y1="12" x2="21.5" y2="12" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'QSELECT':
      return (
        <svg {...p}>
          <polygon points="4,5 20,5 14,12 14,19 10,17 10,12" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.15)" />
        </svg>
      );
    case 'SELECT':
    case 'SELECTALL':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" fill="rgba(56,189,248,0.14)" />
          <polyline points="8,12 11,15 16,9" stroke="#4ade80" strokeWidth="1.8" />
        </svg>
      );
    case 'SELECTSIMILAR':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="7" height="7" stroke="#38bdf8" strokeWidth="1.6" />
          <rect x="13" y="13" width="7" height="7" stroke="#38bdf8" strokeWidth="1.6" />
          <path d="M13 6H19M19 6V12" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'FENCE':
      return (
        <svg {...p}>
          <polyline points="3,17 9,7 15,15 21,6" stroke="#f59e0b" strokeWidth="1.7" strokeDasharray="3 2" />
          <circle cx="9" cy="7" r="1.8" fill="#38bdf8" />
          <circle cx="15" cy="15" r="1.8" fill="#38bdf8" />
        </svg>
      );
    case 'INVERTSELECT':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="4,4 20,4 4,20" fill="#38bdf8" opacity="0.65" />
        </svg>
      );
    case 'SELECTPREV':
      return (
        <svg {...p}>
          <rect x="5" y="7" width="11" height="11" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 2" />
          <path d="M15 5H10A4 4 0 0 0 6 9" stroke="#38bdf8" strokeWidth="1.7" />
          <polyline points="13,3 15,5 13,7" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'FILTER':
      return (
        <svg {...p}>
          <polygon points="3,5 15,5 10.5,11 10.5,18 7.5,16.5 7.5,11" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.18)" />
          <line x1="14" y1="10" x2="21" y2="10" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="14" y1="14" x2="21" y2="14" stroke="#f59e0b" strokeWidth="1.5" />
          <line x1="14" y1="18" x2="20" y2="18" stroke="#4ade80" strokeWidth="1.5" />
        </svg>
      );
    case 'DESELECT':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="3 2" />
          <line x1="8.5" y1="8.5" x2="15.5" y2="15.5" stroke="#f87171" strokeWidth="1.8" />
          <line x1="15.5" y1="8.5" x2="8.5" y2="15.5" stroke="#f87171" strokeWidth="1.8" />
        </svg>
      );
    case 'WPOLYGON':
      return (
        <svg {...p}>
          <polygon points="4,8 12,4 20,9 17,19 6,18" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.22)" />
          <rect x="10" y="10" width="4" height="4" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'CPOLYGON':
      return (
        <svg {...p}>
          <polygon points="4,8 12,4 20,9 17,19 6,18" stroke="#22c55e" strokeWidth="1.6" strokeDasharray="3 2" fill="rgba(34,197,94,0.2)" />
          <line x1="3" y1="15" x2="15" y2="7" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'LASSO':
      return (
        <svg {...p}>
          <path d="M7 6C4 8 4 15 9 17C14 19 20 15 19 10C18 5 11 4 7 6Z" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
          <circle cx="7" cy="17" r="2" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'SCYCLE':
      return (
        <svg {...p}>
          <rect x="5" y="9" width="9" height="9" stroke="#e2e8f0" strokeWidth="1.4" fill="rgba(22,26,33,0.8)" />
          <rect x="10" y="5" width="9" height="9" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.25)" />
        </svg>
      );
    case 'ISOLATEOBJECTS':
      return (
        <svg {...p}>
          <circle cx="12" cy="10" r="5" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.22)" />
          <path d="M9.5 15H14.5M10 18H14" stroke="#f59e0b" strokeWidth="1.6" />
          <circle cx="5" cy="6" r="1.3" fill="#4ade80" />
        </svg>
      );
    case 'HIDEOBJECTS':
      return (
        <svg {...p}>
          <circle cx="12" cy="10" r="5" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2.5 2" />
          <path d="M9.5 15H14.5M10 18H14" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="5" y1="19" x2="19" y2="5" stroke="#f87171" strokeWidth="1.7" />
        </svg>
      );
    case 'UNISOLATEOBJECTS':
      return (
        <svg {...p}>
          <circle cx="12" cy="10" r="5" stroke="#4ade80" strokeWidth="1.6" fill="rgba(74,222,128,0.2)" />
          <path d="M9.5 15H14.5M10 18H14" stroke="#e2e8f0" strokeWidth="1.6" />
          <path d="M12 2V4M4 10H6M18 10H20" stroke="#facc15" strokeWidth="1.5" />
        </svg>
      );
    case 'PICKFIRST':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="10" height="10" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.18)" />
          <polyline points="11,11 19,15 15,16.5 13.5,20" stroke="#e2e8f0" strokeWidth="1.5" fill="#e2e8f0" />
        </svg>
      );
    case 'PICKADD':
      return (
        <svg {...p}>
          <rect x="4" y="6" width="9" height="9" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M16 11V19M12 15H20" stroke="#4ade80" strokeWidth="1.9" />
        </svg>
      );
    case 'FIND':
      return (
        <svg {...p}>
          <circle cx="10.5" cy="10.5" r="6" stroke="#38bdf8" strokeWidth="1.7" />
          <line x1="15" y1="15" x2="20" y2="20" stroke="#f59e0b" strokeWidth="1.9" />
          <text x="8" y="13" fill="#e2e8f0" fontSize="8" fontWeight="bold">A</text>
        </svg>
      );

    // --- FILE / CLIPBOARD / MANAGE ---
    case 'NEW':
      return (
        <svg {...p}>
          <path d="M6 3H14L18 7V21H6V3Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M14 3V7H18" stroke="#94a3b8" strokeWidth="1.3" />
          <path d="M12 11V17M9 14H15" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      );
    case 'OPEN':
      return (
        <svg {...p}>
          <path d="M3 7H9L11 9.5H20V19H3V7Z" stroke="#f59e0b" strokeWidth="1.5" fill="rgba(245,158,11,0.16)" />
          <path d="M5 19L7.5 11.5H21.5L19 19H5Z" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'SAVE':
      return (
        <svg {...p}>
          <path d="M4 4H17L20 7V20H4V4Z" stroke="#38bdf8" strokeWidth="1.6" />
          <rect x="7.5" y="4" width="7" height="5" stroke="#e2e8f0" strokeWidth="1.3" />
          <rect x="7" y="13" width="10" height="7" fill="rgba(56,189,248,0.22)" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'SAVEAS':
      return (
        <svg {...p}>
          <path d="M3 5H15L18 8V19H3V5Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="6" y="12" width="9" height="7" stroke="#38bdf8" strokeWidth="1.3" />
          <path d="M15 3H21V9" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'PRINT':
      return (
        <svg {...p}>
          <rect x="6" y="3.5" width="12" height="5.5" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="3.5" y="9" width="17" height="8" rx="1.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="6.5" y="14" width="11" height="6.5" fill="#181c24" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'UNDO':
      return (
        <svg {...p}>
          <polyline points="9,6 4,10 9,14" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M4 10H14A5 5 0 0 1 14 20H9" stroke="#e2e8f0" strokeWidth="1.7" />
        </svg>
      );
    case 'REDO':
      return (
        <svg {...p}>
          <polyline points="15,6 20,10 15,14" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M20 10H10A5 5 0 0 0 10 20H15" stroke="#e2e8f0" strokeWidth="1.7" />
        </svg>
      );
    case 'CUT':
    case 'CUTCLIP':
      return (
        <svg {...p}>
          <circle cx="6.5" cy="17.5" r="2.8" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx="17.5" cy="17.5" r="2.8" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="8.5" y1="15.5" x2="18" y2="4" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="15.5" y1="15.5" x2="6" y2="4" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'CUTBASE':
      return (
        <svg {...p}>
          <circle cx="6.5" cy="17.5" r="2.5" stroke="#e2e8f0" strokeWidth="1.4" />
          <circle cx="16.5" cy="17.5" r="2.5" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="8.3" y1="15.5" x2="16.5" y2="5" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="14.7" y1="15.5" x2="6.5" y2="5" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="19" cy="6" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'COPY_CLIP':
    case 'COPYCLIP':
      return (
        <svg {...p}>
          <rect x="8" y="7" width="11" height="13" rx="1" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M5 16V4H15" stroke="#94a3b8" strokeWidth="1.5" />
        </svg>
      );
    case 'COPYBASE':
      return (
        <svg {...p}>
          <rect x="8" y="7" width="11" height="13" rx="1" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M5 16V4H15" stroke="#94a3b8" strokeWidth="1.5" />
          <circle cx="8" cy="20" r="2.2" fill="#f59e0b" />
          <line x1="5" y1="20" x2="11" y2="20" stroke="#f59e0b" strokeWidth="1.2" />
          <line x1="8" y1="17" x2="8" y2="22.5" stroke="#f59e0b" strokeWidth="1.2" />
        </svg>
      );
    case 'COPYLINK':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="10" height="12" rx="1" stroke="#94a3b8" strokeWidth="1.4" />
          <path d="M11 14.5A3.5 3.5 0 0 1 14.5 11H16.5A3.5 3.5 0 0 1 16.5 18H14.5" stroke="#38bdf8" strokeWidth="1.6" />
          <path d="M18 14.5H12" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'PASTE':
    case 'PASTECLIP':
      return (
        <svg {...p}>
          <rect x="5" y="5" width="14" height="16" rx="1.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="8.5" y="3" width="7" height="3.5" rx="0.8" fill="#f59e0b" />
          <line x1="8.5" y1="11.5" x2="15.5" y2="11.5" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="8.5" y1="15.5" x2="13.5" y2="15.5" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'PASTEBLOCK':
      return (
        <svg {...p}>
          <rect x="4.5" y="5" width="11.5" height="14" rx="1.2" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="7.5" y="3" width="5.5" height="3" rx="0.6" fill="#f59e0b" />
          <polygon points="15.5,11 21,14 21,19.5 15.5,22 10,19.5 10,14" stroke="#38bdf8" strokeWidth="1.5" fill="#181c24" />
          <polyline points="10,14 15.5,17 21,14" stroke="#e2e8f0" strokeWidth="1.2" />
        </svg>
      );
    case 'PASTEASHYPERLINK':
      return (
        <svg {...p}>
          <circle cx="11" cy="11" r="7.2" stroke="#38bdf8" strokeWidth="1.5" />
          <ellipse cx="11" cy="11" rx="3.4" ry="7.2" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="4" y1="11" x2="18" y2="11" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M13 18.5L16 15.5L20.5 15.5" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );
    case 'PASTEORIG':
      return (
        <svg {...p}>
          <rect x="5" y="5" width="13" height="15" rx="1.2" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="8" y="3" width="7" height="3" rx="0.6" fill="#f59e0b" />
          <path d="M11.5 10V17M8.5 13.5H14.5" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="11.5" cy="13.5" r="1.4" fill="#4ade80" />
        </svg>
      );
    case 'PASTESPEC':
      return (
        <svg {...p}>
          <rect x="4.5" y="5" width="13" height="15" rx="1.2" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="7.5" y="3" width="7" height="3" rx="0.6" fill="#f59e0b" />
          <polygon points="15,12 21,15 15,21 12,17" stroke="#38bdf8" strokeWidth="1.5" fill="#181c24" />
        </svg>
      );
    case 'OLELINKS':
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="9" height="11" rx="1" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M10.5 14A3.5 3.5 0 0 1 14 10.5H17A3.5 3.5 0 0 1 17 17.5H14" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="12.5" y1="14" x2="17" y2="14" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'PURGE':
      return (
        <svg {...p}>
          <path d="M6 7H18L17 20H7L6 7Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M4 7H20M9.5 4H14.5" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="10" y1="11" x2="10" y2="16" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="14" y1="11" x2="14" y2="16" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'AUDIT':
      return (
        <svg {...p}>
          <path d="M12 3L19 6V12C19 16.5 16 19.5 12 21C8 19.5 5 16.5 5 12V6L12 3Z" stroke="#38bdf8" strokeWidth="1.6" />
          <polyline points="8.5,12 11,14.5 15.5,9.5" stroke="#4ade80" strokeWidth="1.8" />
        </svg>
      );
    case 'OPTIONS':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="3.2" stroke="#f59e0b" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="7.5" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5" stroke="#38bdf8" strokeWidth="1.7" />
        </svg>
      );
    case 'UNITS':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="12,6 15,12 12,18 9,12" stroke="#38bdf8" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="1.4" fill="#f59e0b" />
        </svg>
      );

    // --- MARKUPS ---
    case 'MARKUP_CALLOUT':
      return (
        <svg {...p}>
          <path d="M4 5H20V15H11L6 19V15H4V5Z" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="8" y1="9" x2="16" y2="9" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="8" y1="12" x2="13" y2="12" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'MARKUP_HIGHLIGHT':
      return (
        <svg {...p}>
          <path d="M6 17L15 5L19 9L10 19H5L6 17Z" stroke="#f59e0b" strokeWidth="1.6" fill="rgba(245,158,11,0.22)" />
          <line x1="4" y1="20" x2="18" y2="20" stroke="#fde047" strokeWidth="2" />
        </svg>
      );
    case 'MARKUP_STAMP':
      return (
        <svg {...p}>
          <path d="M9.5 10.5C8 8 9.5 4 12 4C14.5 4 16 8 14.5 10.5L15.5 14H8.5L9.5 10.5Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="4" y="14" width="16" height="4" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="5" y1="20" x2="19" y2="20" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'MARKUP_FREEHAND':
      return (
        <svg {...p}>
          <path d="M4 17C7 8 12 18 15 9C16.5 5.5 19.5 7.5 20 11" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );
    case 'MARKUP_TOGGLE':
      return (
        <svg {...p}>
          <path d="M2.5 12C5 7 9 5.5 12 5.5C15 5.5 19 7 21.5 12C19 17 15 18.5 12 18.5C9 18.5 5 17 2.5 12Z" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="2.8" fill="#f59e0b" />
        </svg>
      );

    // --- UI WORKSPACE / RIBBON HELPERS ---
    case 'UI_MODEL_PAPER':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="11" height="12" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="10" y="8" width="11" height="12" fill="#181c24" stroke="#e2e8f0" strokeWidth="1.5" />
        </svg>
      );
    case 'UI_FILE_TABS':
      return (
        <svg {...p}>
          <rect x="3" y="8" width="18" height="12" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M3 8V4.5H10V8M10 8V5.5H16V8" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'UI_LAYOUT_TABS':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="12" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M3 16V19.5H10V16M10 16V19.5H16V16" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'UI_BG_THEME':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" stroke="#e2e8f0" strokeWidth="1.6" />
          <path d="M12 4A8 8 0 0 1 12 20Z" fill="#38bdf8" opacity="0.65" />
        </svg>
      );
    case 'UI_TOOLBARS':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="5" height="16" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="10" y="4" width="11" height="5" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="10" y="12" width="11" height="8" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="2 1.5" />
        </svg>
      );
    case 'UI_GUIDE':
    case 'UI_HELP':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" stroke="#38bdf8" strokeWidth="1.6" />
          <path d="M9.5 9.5A2.5 2.5 0 0 1 14.5 9.5C14.5 11.5 12 11.5 12 14" stroke="#e2e8f0" strokeWidth="1.6" />
          <circle cx="12" cy="17" r="1" fill="#f59e0b" />
        </svg>
      );
    case 'UI_EXPLORER':
      return (
        <svg {...p}>
          <path d="M3 6H9L11 8.5H20V18H3V6Z" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="15" cy="14" r="3" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="17.2" y1="16.2" x2="20" y2="19" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'UI_DESIGN':
      return (
        <svg {...p}>
          <polygon points="4,19 20,19 4,5" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
          <polygon points="8,16 14,16 8,10.5" stroke="#e2e8f0" strokeWidth="1.2" />
        </svg>
      );
    case 'UI_LAYERS_EYE':
      return (
        <svg {...p}>
          <path d="M3 12C5.5 7.5 9 6 12 6C15 6 18.5 7.5 21 12C18.5 16.5 15 18 12 18C9 18 5.5 16.5 3 12Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="2.5" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'UI_LAYERS_FREEZE':
      return (
        <svg {...p}>
          <line x1="12" y1="3" x2="12" y2="21" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="4.2" y1="7.5" x2="19.8" y2="16.5" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="19.8" y1="7.5" x2="4.2" y2="16.5" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'UI_LAYERS_LOCK':
      return (
        <svg {...p}>
          <rect x="6" y="11" width="12" height="9" rx="1.5" stroke="#f59e0b" strokeWidth="1.6" />
          <path d="M8.5 11V8A3.5 3.5 0 0 1 15.5 8V11" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'UI_COLOR_WHEEL':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" stroke="#38bdf8" strokeWidth="1.6" />
          <circle cx="9.5" cy="10" r="2" fill="#ef4444" />
          <circle cx="14.5" cy="10" r="2" fill="#22c55e" />
          <circle cx="12" cy="14.5" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'UI_CLIPBOARD_BASE':
      return (
        <svg {...p}>
          <rect x="7" y="7" width="12" height="13" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="7" cy="20" r="2.3" fill="#f59e0b" />
          <path d="M5 14V4H14" stroke="#94a3b8" strokeWidth="1.4" />
        </svg>
      );
    case 'UI_IMPORT':
      return (
        <svg {...p}>
          <rect x="4" y="13" width="16" height="7" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M12 3V13M8.5 9.5L12 13L15.5 9.5" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      );
    case 'UI_EXPORT':
      return (
        <svg {...p}>
          <rect x="4" y="13" width="16" height="7" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M12 14V4M8.5 7.5L12 4L15.5 7.5" stroke="#4ade80" strokeWidth="1.8" />
        </svg>
      );
    case 'UI_TEMPLATES':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="4" y1="10" x2="20" y2="10" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="10" y1="10" x2="10" y2="20" stroke="#38bdf8" strokeWidth="1.3" />
        </svg>
      );
    case 'UI_DWG_INFO':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="12" y1="10.5" x2="12" y2="16.5" stroke="#e2e8f0" strokeWidth="1.8" />
          <circle cx="12" cy="7.5" r="1.1" fill="#f59e0b" />
        </svg>
      );
    case 'UI_CLEAN_SCREEN':
      return (
        <svg {...p}>
          <path d="M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15" stroke="#f59e0b" strokeWidth="1.7" />
        </svg>
      );
    case 'UI_CMD_LINE':
      return (
        <svg {...p}>
          <rect x="3" y="5" width="18" height="14" rx="1.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <polyline points="7,10 10,12.5 7,15" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="12" y1="15" x2="17" y2="15" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case 'UI_MODE_2D':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="12" y1="4" x2="12" y2="20" stroke="#94a3b8" strokeWidth="1.2" />
        </svg>
      );
    case 'UI_MODE_3D':
      return (
        <svg {...p}>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.14)" />
          <polyline points="4,7.5 12,12 20,7.5" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="12" y1="12" x2="12" y2="21" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'UI_MODE_SPLIT':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="18" height="16" rx="1" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="12" y1="4" x2="12" y2="20" stroke="#38bdf8" strokeWidth="1.6" />
          <rect x="5" y="7" width="5" height="5" stroke="#94a3b8" strokeWidth="1.2" />
          <polygon points="16.5,7 19.5,9 19.5,14 16.5,16 13.5,14 13.5,9" stroke="#38bdf8" strokeWidth="1.2" />
        </svg>
      );
    case 'WSSAVE':
      return (
        <svg {...p}>
          <path d="M5 4H16L19 7V20H5V4Z" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="8" y="4" width="6" height="5" stroke="#e2e8f0" strokeWidth="1.3" />
          <circle cx="15" cy="15" r="3" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'WSSETTINGS':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="3.4" stroke="#38bdf8" strokeWidth="1.6" />
          <path d="M12 3V5.5M12 18.5V21M3 12H5.5M18.5 12H21M5.6 5.6L7.4 7.4M16.6 16.6L18.4 18.4M18.4 5.6L16.6 7.4M7.4 16.6L5.6 18.4" stroke="#e2e8f0" strokeWidth="1.5" />
        </svg>
      );
    case 'CUI':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="7" height="16" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="12" y="4" width="9" height="7" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="12" y="13" width="9" height="7" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );

    // --- 3D MODELING COMMANDS (28) ---
    case 'BOX':
      return (
        <svg {...p}>
          <polygon points="12,3 20,7 20,16.5 12,20.5 4,16.5 4,7" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
          <polyline points="4,7 12,11 20,7" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="12" y1="11" x2="12" y2="20.5" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'CYLINDER':
      return (
        <svg {...p}>
          <ellipse cx="12" cy="6.5" rx="7" ry="3" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
          <path d="M5 6.5V17.5C5 19.2 8.1 20.5 12 20.5C15.9 20.5 19 19.2 19 17.5V6.5" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'CONE':
      return (
        <svg {...p}>
          <ellipse cx="12" cy="18" rx="7.5" ry="2.8" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.16)" />
          <path d="M4.5 18L12 3.5L19.5 18" stroke="#e2e8f0" strokeWidth="1.6" />
        </svg>
      );
    case 'SPHERE':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.2" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.14)" />
          <ellipse cx="12" cy="12" rx="8.2" ry="3.2" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="2.5 2" />
          <path d="M9 7.5A4 4 0 0 1 13 6" stroke="#f8fafc" strokeWidth="1.4" />
        </svg>
      );
    case 'PYRAMID':
      return (
        <svg {...p}>
          <polygon points="12,3.5 20,16 12,20.5 4,16" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.14)" />
          <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'WEDGE':
      return (
        <svg {...p}>
          <polygon points="4,18 20,18 20,14 8,6 4,9" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
          <polyline points="4,9 20,14" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'TORUS':
      return (
        <svg {...p}>
          <ellipse cx="12" cy="12" rx="8.5" ry="5.5" stroke="#38bdf8" strokeWidth="2.2" />
          <ellipse cx="12" cy="12" rx="3.4" ry="1.8" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'HELIX':
      return (
        <svg {...p}>
          <path d="M6 18C6 15 18 15 18 12.5C18 10 6 10 6 7.5C6 5 18 5 18 3.5" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M6 18C6 20 18 20 18 17.5" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'EXTRUDE':
      return (
        <svg {...p}>
          <polygon points="5,15 13,18.5 19,15 11,11.5" stroke="#94a3b8" strokeWidth="1.3" />
          <polygon points="5,8.5 13,12 19,8.5 11,5" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.22)" />
          <line x1="5" y1="8.5" x2="5" y2="15" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="13" y1="12" x2="13" y2="18.5" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="19" y1="8.5" x2="19" y2="15" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M12 2V5M10 3.5L12 2L14 3.5" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'PRESSPULL':
      return (
        <svg {...p}>
          <rect x="5" y="11" width="14" height="9" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
          <path d="M12 3V9M9 6L12 3L15 6" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );
    case 'REVOLVE':
      return (
        <svg {...p}>
          <line x1="12" y1="3" x2="12" y2="21" stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="2.5 2" />
          <path d="M12 6C16.5 6 19 8.5 19 12C19 15.5 16.5 18 12 18" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M12 6C7.5 6 5 8.5 5 12C5 14 6 15.5 7.5 16.5" stroke="#e2e8f0" strokeWidth="1.4" strokeDasharray="2 2" />
        </svg>
      );
    case 'SWEEP':
      return (
        <svg {...p}>
          <path d="M5 18C5 11 11 11 12 8C13 5 18 5 19 5" stroke="#38bdf8" strokeWidth="4" strokeOpacity="0.4" />
          <path d="M5 18C5 11 11 11 12 8C13 5 18 5 19 5" stroke="#e2e8f0" strokeWidth="1.4" />
          <circle cx="5" cy="18" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'LOFT':
      return (
        <svg {...p}>
          <ellipse cx="12" cy="6" rx="5" ry="2.2" stroke="#38bdf8" strokeWidth="1.6" />
          <polygon points="5,18 19,18 17,15 7,15" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="7" y1="6.5" x2="5" y2="18" stroke="#94a3b8" strokeWidth="1.4" />
          <line x1="17" y1="6.5" x2="19" y2="18" stroke="#94a3b8" strokeWidth="1.4" />
        </svg>
      );
    case 'UNION':
      return (
        <svg {...p}>
          <path d="M4 9H11V5H20V14H15V19H4V9Z" stroke="#38bdf8" strokeWidth="1.7" fill="rgba(56,189,248,0.2)" />
        </svg>
      );
    case 'SUBTRACT':
      return (
        <svg {...p}>
          <path d="M4 8H13V13H16V19H4V8Z" stroke="#38bdf8" strokeWidth="1.7" fill="rgba(56,189,248,0.2)" />
          <rect x="11" y="4" width="9" height="9" stroke="#f59e0b" strokeWidth="1.4" strokeDasharray="2.5 1.8" />
        </svg>
      );
    case 'INTERSECT':
      return (
        <svg {...p}>
          <rect x="4" y="8" width="10" height="11" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="2 2" />
          <rect x="10" y="4" width="10" height="11" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="2 2" />
          <rect x="10" y="8" width="4" height="7" stroke="#38bdf8" strokeWidth="1.7" fill="rgba(56,189,248,0.35)" />
        </svg>
      );
    case 'SECTIONPLANE':
      return (
        <svg {...p}>
          <polygon points="4,10 12,5 20,10 20,18 12,21 4,18" stroke="#94a3b8" strokeWidth="1.4" />
          <polygon points="3,12 21,9 21,13 3,16" stroke="#f59e0b" strokeWidth="1.5" fill="rgba(245,158,11,0.24)" />
        </svg>
      );
    case 'SHELL':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="16" height="14" stroke="#38bdf8" strokeWidth="1.6" />
          <rect x="7.5" y="8.5" width="9" height="7" stroke="#e2e8f0" strokeWidth="1.4" strokeDasharray="2 1.5" />
        </svg>
      );
    case '3DORBIT':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7.5" stroke="#38bdf8" strokeWidth="1.5" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.5" transform="rotate(-25 12 12)" stroke="#f59e0b" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="2" fill="#e2e8f0" />
        </svg>
      );
    case '3DMOVE':
      return (
        <svg {...p}>
          <line x1="12" y1="14" x2="12" y2="4" stroke="#38bdf8" strokeWidth="1.8" />
          <polyline points="9.5,6.5 12,4 14.5,6.5" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="12" y1="14" x2="20" y2="18" stroke="#ef4444" strokeWidth="1.8" />
          <line x1="12" y1="14" x2="4" y2="18" stroke="#22c55e" strokeWidth="1.8" />
        </svg>
      );
    case '3DROTATE':
      return (
        <svg {...p}>
          <ellipse cx="12" cy="12" rx="8" ry="3.5" stroke="#ef4444" strokeWidth="1.5" />
          <ellipse cx="12" cy="12" rx="3.5" ry="8" stroke="#22c55e" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="7.5" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="3 2" />
        </svg>
      );
    case '3DSCALE':
      return (
        <svg {...p}>
          <rect x="4" y="10" width="9" height="9" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="7" y="4" width="13" height="13" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="13" y1="10" x2="20" y2="4" stroke="#f59e0b" strokeWidth="1.6" />
        </svg>
      );
    case '3DARRAY':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="5" height="5" stroke="#38bdf8" strokeWidth="1.4" />
          <rect x="13" y="4" width="5" height="5" stroke="#38bdf8" strokeWidth="1.4" />
          <rect x="6" y="13" width="5" height="5" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="15" y="13" width="5" height="5" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case '3DMIRROR':
      return (
        <svg {...p}>
          <polygon points="4,17 9,7 9,17" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="20,17 15,7 15,17" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.2)" />
          <line x1="12" y1="4" x2="12" y2="20" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="2.5 2" />
        </svg>
      );
    case '3DPLAN':
      return (
        <svg {...p}>
          <polygon points="3,16 11,20 21,15 13,11" stroke="#94a3b8" strokeWidth="1.3" />
          <polygon points="5,13 5,6 12,3 19,6 19,13 12,16" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.22)" />
          <line x1="12" y1="3" x2="12" y2="16" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'STLOUT':
    case 'OBJOUT':
      return (
        <svg {...p}>
          <polygon points="12,3 19,7 19,14 12,18 5,14 5,7" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M12 13V21M9 18L12 21L15 18" stroke="#4ade80" strokeWidth="1.7" />
        </svg>
      );
    case 'VPOINT3D':
      return (
        <svg {...p}>
          <polygon points="12,4 19,8 19,16 12,20 5,16 5,8" stroke="#f59e0b" strokeWidth="1.6" />
          <polyline points="5,8 12,12 19,8" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="12" y1="12" x2="12" y2="20" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    // --- LAYOUT & LAYOUT TOOLS ---
    case 'NEWLAYOUT':
      return (
        <svg {...p}>
          <path d="M5 4H14L18 8V20H5V4Z" stroke="#e2e8f0" strokeWidth="1.5" />
          <path d="M14 4V8H18" stroke="#94a3b8" strokeWidth="1.3" />
          <rect x="7.5" y="10.5" width="7" height="6" stroke="#38bdf8" strokeWidth="1.3" />
          <path d="M17.5 14V19M15 16.5H20" stroke="#f59e0b" strokeWidth="1.8" />
        </svg>
      );
    case 'PAGESETUP':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="16" height="14" stroke="#e2e8f0" strokeWidth="1.5" />
          <rect x="6.5" y="7.5" width="11" height="9" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="2.2 1.5" />
          <path d="M14 14L19 19" stroke="#f59e0b" strokeWidth="1.8" />
          <circle cx="13" cy="13" r="2.2" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'VPCLIP':
      return (
        <svg {...p}>
          <rect x="4" y="6" width="11" height="10" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 1.5" />
          <polygon points="9,5 19,7 18,18 8,16" stroke="#38bdf8" strokeWidth="1.7" fill="rgba(56,189,248,0.16)" />
        </svg>
      );
    case 'VPLOCK':
      return (
        <svg {...p}>
          <rect x="6" y="10.5" width="12" height="9.5" rx="1.5" stroke="#f59e0b" strokeWidth="1.6" fill="rgba(245,158,11,0.18)" />
          <path d="M8.5 10.5V7.5A3.5 3.5 0 0 1 15.5 7.5V10.5" stroke="#e2e8f0" strokeWidth="1.6" />
          <circle cx="12" cy="15" r="1.4" fill="#f59e0b" />
        </svg>
      );
    case 'VIEWBASE':
      return (
        <svg {...p}>
          <polygon points="4,16 11,19 20,14 13,11" stroke="#94a3b8" strokeWidth="1.3" />
          <polygon points="5,13 5,6 12,3.5 19,6 19,13 12,15.5" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.22)" />
          <line x1="12" y1="3.5" x2="12" y2="15.5" stroke="#e2e8f0" strokeWidth="1.2" />
        </svg>
      );
    case 'VIEWPROJ':
      return (
        <svg {...p}>
          <rect x="3.5" y="4" width="7.5" height="7.5" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="13" y="4" width="7.5" height="7.5" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="3.5" y="13" width="7.5" height="7.5" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M12.5 16.5H19M16.5 14L19 16.5L16.5 19" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'VIEWSECTION':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="16" height="14" stroke="#94a3b8" strokeWidth="1.4" />
          <line x1="12" y1="3" x2="12" y2="21" stroke="#ef4444" strokeWidth="1.6" strokeDasharray="3 1.5" />
          <path d="M5 10L9 6M5 15L11 9M6 19L11.5 13.5" stroke="#38bdf8" strokeWidth="1.3" />
        </svg>
      );
    case 'VIEWDETAIL':
      return (
        <svg {...p}>
          <circle cx="10.5" cy="10.5" r="6" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.14)" />
          <line x1="15" y1="15" x2="20.5" y2="20.5" stroke="#f59e0b" strokeWidth="2.1" />
          <line x1="8" y1="10.5" x2="13" y2="10.5" stroke="#e2e8f0" strokeWidth="1.3" />
          <line x1="10.5" y1="8" x2="10.5" y2="13" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'VIEWUPDATE':
    case 'UI_AUTO_UPDATE':
      return (
        <svg {...p}>
          <rect x="4" y="6" width="16" height="12" stroke="#94a3b8" strokeWidth="1.3" />
          <path d="M8.5 10.5A4 4 0 0 1 15.5 10.5" stroke="#38bdf8" strokeWidth="1.7" />
          <polyline points="14,8.5 16,10.5 13.5,12" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M15.5 13.5A4 4 0 0 1 8.5 13.5" stroke="#4ade80" strokeWidth="1.7" />
          <polyline points="10,15.5 8,13.5 10.5,12" stroke="#4ade80" strokeWidth="1.5" />
        </svg>
      );
    case 'UI_EDIT_VIEW':
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="14" height="11" stroke="#38bdf8" strokeWidth="1.5" />
          <path d="M13 18.5L19.5 12L21.5 14L15 20.5H13V18.5Z" fill="#f59e0b" stroke="#f59e0b" strokeWidth="1" />
        </svg>
      );
    case 'UI_EDIT_COMPONENTS':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="7" height="6" stroke="#38bdf8" strokeWidth="1.4" />
          <rect x="4" y="13" width="7" height="6" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="13" y="9" width="7" height="6" stroke="#f59e0b" strokeWidth="1.4" />
        </svg>
      );
    case 'UI_SYMBOL_SKETCH':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="2 1.5" />
          <path d="M7 16L17 6M14 6H17V9" stroke="#38bdf8" strokeWidth="1.7" />
          <circle cx="8" cy="15" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'UI_DISPLAY_MAPS':
      return (
        <svg {...p}>
          <polygon points="3.5,6.5 9,4.5 15,6.5 20.5,4.5 20.5,17.5 15,19.5 9,17.5 3.5,19.5" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.16)" />
          <line x1="9" y1="4.5" x2="9" y2="17.5" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="15" y1="6.5" x2="15" y2="19.5" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="15" cy="11.5" r="2" fill="#f59e0b" />
        </svg>
      );
    case 'UI_LAYER_VISIBILITY':
      return (
        <svg {...p}>
          <polygon points="12,4 20,8 12,12 4,8" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.22)" />
          <polyline points="4,12 12,16 20,12" stroke="#e2e8f0" strokeWidth="1.4" />
          <polyline points="4,16 12,20 20,16" stroke="#94a3b8" strokeWidth="1.4" />
        </svg>
      );
    case 'UI_REFERENCE_SYSTEM':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#94a3b8" strokeWidth="1.3" />
          <line x1="9.3" y1="4" x2="9.3" y2="20" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="14.7" y1="4" x2="14.7" y2="20" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="4" y1="9.3" x2="20" y2="9.3" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="4" y1="14.7" x2="20" y2="14.7" stroke="#38bdf8" strokeWidth="1.2" />
          <circle cx="17" cy="7" r="2.2" fill="#f59e0b" />
        </svg>
      );
    case 'LEGEND':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="6" y="7" width="3.5" height="2.5" fill="#38bdf8" />
          <line x1="11" y1="8.2" x2="18" y2="8.2" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="6" y="11" width="3.5" height="2.5" fill="#f59e0b" />
          <line x1="11" y1="12.2" x2="18" y2="12.2" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="6" y="15" width="3.5" height="2.5" fill="#4ade80" />
          <line x1="11" y1="16.2" x2="18" y2="16.2" stroke="#e2e8f0" strokeWidth="1.4" />
        </svg>
      );
    case 'NORTHARROW':
      return (
        <svg {...p}>
          <polygon points="12,3 17,19 12,15.5 7,19" stroke="#e2e8f0" strokeWidth="1.5" />
          <polygon points="12,3 17,19 12,15.5" fill="#38bdf8" />
          <circle cx="12" cy="19.5" r="1.2" fill="#f59e0b" />
        </svg>
      );
    case 'SCALEBAR':
      return (
        <svg {...p}>
          <rect x="3" y="10" width="18" height="5" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="3" y="10" width="4.5" height="5" fill="#e2e8f0" />
          <rect x="12" y="10" width="4.5" height="5" fill="#e2e8f0" />
          <line x1="3" y1="7" x2="3" y2="9.5" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="12" y1="7" x2="12" y2="9.5" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="21" y1="7" x2="21" y2="9.5" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'COLOR':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" stroke="#e2e8f0" strokeWidth="1.4" />
          <path d="M12 4A8 8 0 0 1 20 12H12V4Z" fill="#ef4444" />
          <path d="M20 12A8 8 0 0 1 12 20V12H20Z" fill="#38bdf8" />
          <path d="M12 20A8 8 0 0 1 4 12H12V20Z" fill="#4ade80" />
          <path d="M4 12A8 8 0 0 1 12 4V12H4Z" fill="#f59e0b" />
        </svg>
      );
    case 'CETRANSPARENCY':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="5" y="5" width="4.5" height="4.5" fill="#e2e8f0" opacity="0.7" />
          <rect x="14" y="5" width="4.5" height="4.5" fill="#e2e8f0" opacity="0.4" />
          <rect x="9.5" y="9.5" width="4.5" height="4.5" fill="#38bdf8" opacity="0.7" />
          <rect x="5" y="14" width="4.5" height="4.5" fill="#e2e8f0" opacity="0.3" />
          <rect x="14" y="14" width="4.5" height="4.5" fill="#38bdf8" opacity="0.4" />
        </svg>
      );
    case 'SCALELISTEDIT':
      return (
        <svg {...p}>
          <polygon points="4,19 20,5 20,19" stroke="#f59e0b" strokeWidth="1.5" fill="rgba(245,158,11,0.18)" />
          <line x1="8" y1="19" x2="8" y2="16.5" stroke="#e2e8f0" strokeWidth="1.3" />
          <line x1="12" y1="19" x2="12" y2="15" stroke="#e2e8f0" strokeWidth="1.3" />
          <line x1="16" y1="19" x2="16" y2="16.5" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'TABLESTYLE':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="17" height="15" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="3.5" y="4.5" width="17" height="4" fill="rgba(56,189,248,0.35)" />
          <line x1="3.5" y1="8.5" x2="20.5" y2="8.5" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="3.5" y1="13.5" x2="20.5" y2="13.5" stroke="#94a3b8" strokeWidth="1.1" />
          <line x1="9.5" y1="8.5" x2="9.5" y2="19.5" stroke="#94a3b8" strokeWidth="1.1" />
          <line x1="15" y1="8.5" x2="15" y2="19.5" stroke="#94a3b8" strokeWidth="1.1" />
        </svg>
      );
    case 'PLOTSTYLE':
      return (
        <svg {...p}>
          <rect x="6" y="4" width="12" height="5" stroke="#94a3b8" strokeWidth="1.3" />
          <rect x="4" y="9" width="16" height="7" stroke="#e2e8f0" strokeWidth="1.4" />
          <rect x="6.5" y="13.5" width="11" height="6.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.3" />
          <line x1="8.5" y1="16.5" x2="15.5" y2="16.5" stroke="#f59e0b" strokeWidth="1.3" />
        </svg>
      );
    case 'DDPTYPE':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="6" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="12" y1="3" x2="12" y2="21" stroke="#e2e8f0" strokeWidth="1.4" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#e2e8f0" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="1.8" fill="#f59e0b" />
        </svg>
      );
    case 'MLSTYLE':
      return (
        <svg {...p}>
          <line x1="4" y1="7" x2="20" y2="7" stroke="#38bdf8" strokeWidth="1.7" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="#94a3b8" strokeWidth="1.1" strokeDasharray="2.5 2" />
          <line x1="4" y1="17" x2="20" y2="17" stroke="#38bdf8" strokeWidth="1.7" />
          <line x1="4" y1="7" x2="4" y2="17" stroke="#f59e0b" strokeWidth="1.5" />
          <line x1="20" y1="7" x2="20" y2="17" stroke="#f59e0b" strokeWidth="1.5" />
        </svg>
      );
    case 'THICKNESS':
      return (
        <svg {...p}>
          <polygon points="4,9 14,5 20,8 10,12" stroke="#38bdf8" strokeWidth="1.4" fill="rgba(56,189,248,0.22)" />
          <polygon points="4,9 10,12 10,19 4,16" stroke="#e2e8f0" strokeWidth="1.3" fill="rgba(148,163,184,0.2)" />
          <polygon points="10,12 20,8 20,15 10,19" stroke="#e2e8f0" strokeWidth="1.3" />
        </svg>
      );
    case 'LIMITS':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="16" height="14" stroke="#94a3b8" strokeWidth="1.3" strokeDasharray="3 1.5" />
          <path d="M4 19L4 14M4 19L9 19" stroke="#38bdf8" strokeWidth="2" />
          <path d="M20 5L15 5M20 5L20 10" stroke="#f59e0b" strokeWidth="2" />
        </svg>
      );
    case 'RENAME':
      return (
        <svg {...p}>
          <rect x="3.5" y="7" width="17" height="10" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <text x="6.5" y="14.5" fill="#e2e8f0" fontSize="7.5" fontWeight="700" fontFamily="monospace">Ab</text>
          <line x1="16.5" y1="5" x2="16.5" y2="19" stroke="#38bdf8" strokeWidth="1.6" />
          <line x1="14.5" y1="5" x2="18.5" y2="5" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="14.5" y1="19" x2="18.5" y2="19" stroke="#38bdf8" strokeWidth="1.4" />
        </svg>
      );
    case 'LAYISO':
    case 'LAYUNISO':
    case 'LAYFRZ':
    case 'LAYOFF':
    case 'LAYON':
    case 'LAYTHW':
    case 'LAYLCK':
    case 'LAYULK':
    case 'LAYMCUR':
    case 'LAYCUR':
    case 'LAYERP':
      return (
        <svg {...p}>
          <polygon points="12,4 20,8 12,12 4,8" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.2)" />
          <polyline points="4,13 12,17 20,13" stroke={command === 'LAYFRZ' ? '#7dd3fc' : command === 'LAYOFF' ? '#64748b' : '#e2e8f0'} strokeWidth="1.4" />
          <polyline points="4,17 12,21 20,17" stroke={command === 'LAYLCK' || command === 'LAYISO' ? '#f59e0b' : '#94a3b8'} strokeWidth="1.4" />
        </svg>
      );
    case 'SPELL':
      return (
        <svg {...p}>
          <text x="3" y="11" fill="#e2e8f0" fontSize="8" fontWeight="700" fontFamily="sans-serif">ABC</text>
          <polyline points="6,16 10,20 19,11" stroke="#34d399" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'DRAWORDER':
      return (
        <svg {...p}>
          <rect x="4" y="9" width="10" height="10" rx="1" stroke="#94a3b8" strokeWidth="1.4" fill="rgba(148,163,184,0.16)" />
          <rect x="10" y="4" width="10" height="10" rx="1" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.28)" />
        </svg>
      );
    case 'UPDATEFIELD':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="16" height="14" rx="1.5" stroke="#94a3b8" strokeWidth="1.3" fill="rgba(148,163,184,0.12)" />
          <path d="M8 12a4 4 0 0 1 6.8-2.8L16 10.4" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
          <polyline points="16,7.5 16,10.5 13,10.5" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="7" y1="15.5" x2="17" y2="15.5" stroke="#34d399" strokeWidth="1.4" />
        </svg>
      );
    case 'REFEDIT':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="13" height="13" rx="1" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2.5 1.5" />
          <path d="M11 19l8-8 2 2-8 8H11v-2z" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.22)" />
        </svg>
      );
    case 'DATAEXTRACTION':
      return (
        <svg {...p}>
          <rect x="3.5" y="4" width="13" height="16" rx="1" stroke="#94a3b8" strokeWidth="1.4" />
          <line x1="3.5" y1="9" x2="16.5" y2="9" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="9" y1="4" x2="9" y2="20" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M15 15h6m-2.5-2.5L21 15l-2.5 2.5" stroke="#38bdf8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'DATALINK':
    case 'DATALINKUPDATE':
      return (
        <svg {...p}>
          <rect x="3" y="4" width="12" height="14" rx="1" stroke="#34d399" strokeWidth="1.4" fill="rgba(52,211,153,0.12)" />
          <line x1="3" y1="8.5" x2="15" y2="8.5" stroke="#34d399" strokeWidth="1.2" />
          <path d="M13 17a3 3 0 0 1 0-4.2l2-2a3 3 0 0 1 4.2 4.2l-.9.9" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'ACTRECORD':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7.5" stroke="#94a3b8" strokeWidth="1.4" />
          <circle cx="12" cy="12" r="4" fill="#ef4444" />
        </svg>
      );
    case 'ACTSTOP':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7.5" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="8.5" y="8.5" width="7" height="7" rx="0.8" fill="#f59e0b" />
        </svg>
      );
    case 'ACTPLAY':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7.5" stroke="#94a3b8" strokeWidth="1.4" />
          <polygon points="10,8.5 16.5,12 10,15.5" fill="#34d399" />
        </svg>
      );
    case 'APPLOAD':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" rx="2" stroke="#94a3b8" strokeWidth="1.4" />
          <path d="M12 16V8m0 0l-3.5 3.5M12 8l3.5 3.5" stroke="#38bdf8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'SCRIPT':
      return (
        <svg {...p}>
          <path d="M6 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" stroke="#94a3b8" strokeWidth="1.4" />
          <polygon points="10,8.5 15.5,12 10,15.5" fill="#38bdf8" />
        </svg>
      );
    case 'VBARUN':
    case 'VBAIDE':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <path d="M7.5 10l3 2-3 2m4.5 0h4" stroke={command === 'VBARUN' ? '#34d399' : '#38bdf8'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'VLISP':
      return (
        <svg {...p}>
          <path d="M8 6c-2 0-2.5 2-2.5 3.5S4 12 4 12s1.5 1 1.5 2.5S6 18 8 18" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16 6c2 0 2.5 2 2.5 3.5S20 12 20 12s-1.5 1-1.5 2.5S18 18 16 18" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
          <text x="9.3" y="15" fill="#fbbf24" fontSize="8.5" fontWeight="700" fontFamily="monospace">λ</text>
        </svg>
      );
    case 'IMAGEADJUST':
    case 'IMAGEQUALITY':
    case 'IMAGEFRAME':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="17" height="15" rx="1" stroke={command === 'IMAGEFRAME' ? '#38bdf8' : '#94a3b8'} strokeWidth={command === 'IMAGEFRAME' ? '1.8' : '1.4'} />
          <circle cx="8.5" cy="9.5" r="1.8" fill="#fbbf24" />
          <polyline points="5,17 10,12 13.5,15 16.5,11.5 19.5,17" stroke="#34d399" strokeWidth="1.4" fill="none" />
        </svg>
      );
    case 'UCS':
    case 'UCSMAN':
      return (
        <svg {...p}>
          <line x1="6" y1="18" x2="6" y2="5" stroke="#34d399" strokeWidth="1.7" />
          <polyline points="4,7 6,5 8,7" stroke="#34d399" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="6" y1="18" x2="19" y2="18" stroke="#f87171" strokeWidth="1.7" />
          <polyline points="17,16 19,18 17,20" stroke="#f87171" strokeWidth="1.4" strokeLinecap="round" />
          {command === 'UCSMAN' && <rect x="11" y="6" width="8" height="8" rx="1" stroke="#38bdf8" strokeWidth="1.4" fill="rgba(56,189,248,0.18)" />}
        </svg>
      );
    case 'GEOGRAPHICLOCATION':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.12)" />
          <ellipse cx="12" cy="12" rx="3.5" ry="8" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="4" y1="12" x2="20" y2="12" stroke="#94a3b8" strokeWidth="1.2" />
        </svg>
      );
    case 'STANDARDS':
    case 'CHECKSTANDARDS':
      return (
        <svg {...p}>
          <path d="M12 3.5l7 3v5.5c0 4.5-3 7.5-7 8.5-4-1-7-4-7-8.5V6.5l7-3z" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.16)" />
          <polyline points="8.5,12 11,14.5 15.5,9.5" stroke="#34d399" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'LAYTRANS':
      return (
        <svg {...p}>
          <polygon points="9,4 15,7 9,10 3,7" stroke="#94a3b8" strokeWidth="1.3" />
          <polygon points="15,14 21,17 15,20 9,17" stroke="#38bdf8" strokeWidth="1.4" fill="rgba(56,189,248,0.22)" />
          <path d="M12 10v3h3" stroke="#34d399" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'LAYOUTWIZARD':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="6.5" y="6.5" width="11" height="8" stroke="#38bdf8" strokeWidth="1.3" />
          <path d="M16 17l3-3m0 3v-3h-3" stroke="#fbbf24" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'DSETTINGS':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" rx="2" stroke="#94a3b8" strokeWidth="1.4" />
          <circle cx="8.5" cy="8.5" r="1.4" fill="#38bdf8" />
          <circle cx="15.5" cy="8.5" r="1.4" fill="#38bdf8" />
          <circle cx="8.5" cy="15.5" r="1.4" fill="#34d399" />
          <line x1="13.5" y1="15.5" x2="17" y2="15.5" stroke="#f59e0b" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'TABLET':
      return (
        <svg {...p}>
          <rect x="3" y="5" width="18" height="14" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="5.5" y="7.5" width="11" height="9" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="17" y1="7" x2="21" y2="3" stroke="#fbbf24" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 'LIST':
    case 'STATUS':
    case 'TIME':
    case 'SETVAR':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <line x1="7" y1="8.5" x2="17" y2="8.5" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="7" y1="12" x2="17" y2="12" stroke="#cbd5e1" strokeWidth="1.4" />
          <line x1="7" y1="15.5" x2="13.5" y2="15.5" stroke="#34d399" strokeWidth="1.4" />
        </svg>
      );
    case 'MASSPROP':
      return (
        <svg {...p}>
          <polygon points="12,4 20,8 20,16 12,20 4,16 4,8" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.16)" />
          <line x1="12" y1="12" x2="12" y2="20" stroke="#94a3b8" strokeWidth="1.2" />
          <circle cx="12" cy="11.5" r="2" fill="#fbbf24" />
        </svg>
      );
    case 'MEASURERADIUS':
      return (
        <svg {...p}>
          <circle cx="11" cy="13" r="7" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="11" y1="13" x2="16" y2="8" stroke="#38bdf8" strokeWidth="1.7" />
          <circle cx="11" cy="13" r="1.5" fill="#fbbf24" />
        </svg>
      );
    case 'MEASUREANGLE':
      return (
        <svg {...p}>
          <polyline points="19,18 5,18 16,6" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12.5 18a7.5 7.5 0 0 0-2.6-5.7" stroke="#38bdf8" strokeWidth="1.5" />
        </svg>
      );
    case 'QUICKCALC':
      return (
        <svg {...p}>
          <rect x="5" y="3.5" width="14" height="17" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="7" y="5.5" width="10" height="3.5" fill="rgba(56,189,248,0.35)" stroke="#38bdf8" strokeWidth="1" />
          <circle cx="8" cy="12" r="1" fill="#e2e8f0" /><circle cx="12" cy="12" r="1" fill="#e2e8f0" /><circle cx="16" cy="12" r="1" fill="#34d399" />
          <circle cx="8" cy="15.5" r="1" fill="#e2e8f0" /><circle cx="12" cy="15.5" r="1" fill="#e2e8f0" /><circle cx="16" cy="15.5" r="1" fill="#fbbf24" />
        </svg>
      );
    case 'ALIASEDIT':
      return (
        <svg {...p}>
          <rect x="3.5" y="5" width="17" height="14" rx="1.5" stroke="#94a3b8" strokeWidth="1.4" />
          <text x="5.5" y="14.5" fill="#38bdf8" fontSize="6.8" fontWeight="700" fontFamily="monospace">PGP</text>
        </svg>
      );
    case 'DONUT':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="7.5" stroke="#38bdf8" strokeWidth="3.5" />
        </svg>
      );
    case 'DIVIDE':
    case 'MEASURE':
      return (
        <svg {...p}>
          <line x1="4" y1="16" x2="20" y2="8" stroke="#94a3b8" strokeWidth="1.6" />
          <circle cx="7.5" cy="14.2" r="1.6" fill="#38bdf8" />
          <circle cx="12" cy="12" r="1.6" fill="#38bdf8" />
          <circle cx="16.5" cy="9.8" r="1.6" fill={command === 'MEASURE' ? '#fbbf24' : '#38bdf8'} />
        </svg>
      );
    case 'REGION':
    case 'SOLID':
      return (
        <svg {...p}>
          <polygon points="4,17 9,6 20,7 16,19" stroke="#38bdf8" strokeWidth="1.5" fill={command === 'SOLID' ? 'rgba(56,189,248,0.45)' : 'rgba(56,189,248,0.16)'} />
        </svg>
      );
    case '3DPOLY':
      return (
        <svg {...p}>
          <polyline points="4,18 9,8 15,13 20,5" stroke="#34d399" strokeWidth="1.8" />
          <circle cx="4" cy="18" r="1.5" fill="#38bdf8" />
          <circle cx="20" cy="5" r="1.5" fill="#fbbf24" />
        </svg>
      );
    case 'PEDIT':
    case 'SPLINEDIT':
      return (
        <svg {...p}>
          <path d={command === 'SPLINEDIT' ? 'M4 17C8 5 16 19 20 7' : 'M4 17L10 7L15 15L20 6'} stroke="#e2e8f0" strokeWidth="2.2" />
          <rect x="8.5" y="5.5" width="3" height="3" fill="#38bdf8" />
          <rect x="13.5" y="13.5" width="3" height="3" fill="#fbbf24" />
        </svg>
      );
    case 'ARRAYPATH':
      return (
        <svg {...p}>
          <path d="M4 18Q12 6 20 14" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="2 2" />
          <rect x="4" y="15" width="3" height="3" fill="#38bdf8" />
          <rect x="10.5" y="9" width="3" height="3" fill="#38bdf8" />
          <rect x="17" y="11" width="3" height="3" fill="#34d399" />
        </svg>
      );
    case 'ARRAYPOLAR':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="2" fill="#fbbf24" />
          <circle cx="12" cy="5" r="2" fill="#38bdf8" />
          <circle cx="19" cy="12" r="2" fill="#38bdf8" />
          <circle cx="12" cy="19" r="2" fill="#38bdf8" />
          <circle cx="5" cy="12" r="2" fill="#38bdf8" />
        </svg>
      );
    case 'BLEND':
      return (
        <svg {...p}>
          <line x1="3" y1="18" x2="8" y2="18" stroke="#94a3b8" strokeWidth="1.7" />
          <path d="M8 18C12 18 12 6 16 6" stroke="#38bdf8" strokeWidth="1.9" />
          <line x1="16" y1="6" x2="21" y2="6" stroke="#94a3b8" strokeWidth="1.7" />
        </svg>
      );
    case 'BREAKATPOINT':
      return (
        <svg {...p}>
          <line x1="3" y1="16" x2="11" y2="10" stroke="#e2e8f0" strokeWidth="1.8" />
          <line x1="13" y1="9" x2="21" y2="5" stroke="#38bdf8" strokeWidth="1.8" />
          <line x1="12" y1="5" x2="12" y2="15" stroke="#f87171" strokeWidth="1.5" />
        </svg>
      );
    case 'CHSPACE':
      return (
        <svg {...p}>
          <rect x="3.5" y="4.5" width="10" height="10" stroke="#94a3b8" strokeWidth="1.3" />
          <rect x="10.5" y="9.5" width="10" height="10" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.16)" />
          <path d="M8 8l7 7m0-4v4h-4" stroke="#fbbf24" strokeWidth="1.4" />
        </svg>
      );
    case 'REVERSE':
      return (
        <svg {...p}>
          <path d="M5 9h14l-3.5-3.5M19 15H5l3.5 3.5" stroke="#38bdf8" strokeWidth="1.7" />
        </svg>
      );
    case 'SETBYLAYER':
      return (
        <svg {...p}>
          <polygon points="12,4 20,8 12,12 4,8" stroke="#34d399" strokeWidth="1.5" fill="rgba(52,211,153,0.22)" />
          <polyline points="7,16.5 10.5,19.5 17,13" stroke="#38bdf8" strokeWidth="1.8" />
        </svg>
      );
    case 'BURST':
      return (
        <svg {...p}>
          <rect x="5" y="5" width="7" height="7" stroke="#fbbf24" strokeWidth="1.4" />
          <path d="M14 14l5 5M14 10h6M10 14v6" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'BREAKLINE':
      return (
        <svg {...p}>
          <polyline points="3,12 9,12 10.5,7 13.5,17 15,12 21,12" stroke="#38bdf8" strokeWidth="1.7" />
        </svg>
      );
    case 'ARCTEXT':
      return (
        <svg {...p}>
          <path d="M4 16A10 10 0 0 1 20 16" stroke="#94a3b8" strokeWidth="1.4" />
          <text x="6.5" y="10.5" fill="#38bdf8" fontSize="8" fontWeight="700">ABC</text>
        </svg>
      );
    case 'TXTEXP':
      return (
        <svg {...p}>
          <text x="4" y="15" fill="#cbd5e1" fontSize="11" fontWeight="700" fontFamily="monospace">T</text>
          <path d="M13 12h7m-2.5-2.5L20 12l-2.5 2.5" stroke="#fbbf24" strokeWidth="1.6" />
        </svg>
      );
    case 'FLATTEN':
      return (
        <svg {...p}>
          <polygon points="4,15 12,19 20,15 12,11" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.22)" />
          <path d="M12 4v6m-2.5-2.5L12 10l2.5-2.5" stroke="#34d399" strokeWidth="1.6" />
        </svg>
      );
    case 'TCOUNT':
      return (
        <svg {...p}>
          <text x="3.5" y="15.5" fill="#38bdf8" fontSize="9.5" fontWeight="700" fontFamily="monospace">123</text>
        </svg>
      );
    case 'DIMJOGGED':
      return (
        <svg {...p}>
          <path d="M16 4A10 10 0 0 1 20 17" stroke="#94a3b8" strokeWidth="1.4" />
          <polyline points="4,16 10,13 11,17 17,11" stroke="#38bdf8" strokeWidth="1.6" />
        </svg>
      );
    case 'TOLERANCE':
      return (
        <svg {...p}>
          <rect x="3" y="8" width="18" height="8" stroke="#38bdf8" strokeWidth="1.4" />
          <line x1="9" y1="8" x2="9" y2="16" stroke="#38bdf8" strokeWidth="1.2" />
          <line x1="15" y1="8" x2="15" y2="16" stroke="#38bdf8" strokeWidth="1.2" />
          <circle cx="6" cy="12" r="1.5" stroke="#e2e8f0" strokeWidth="1.2" />
        </svg>
      );
    case 'DIMBREAK':
    case 'DIMSPACE':
    case 'DIMEDIT_OBLIQUE':
    case 'DIMINSPECT':
      return (
        <svg {...p}>
          <line x1="4" y1="16" x2="4" y2="7" stroke="#94a3b8" strokeWidth="1.3" />
          <line x1="20" y1="16" x2="20" y2="7" stroke="#94a3b8" strokeWidth="1.3" />
          <line x1="4" y1="10" x2="20" y2="10" stroke="#38bdf8" strokeWidth="1.6" />
          {command === 'DIMINSPECT' && <rect x="7" y="13" width="10" height="5" rx="2.5" stroke="#fbbf24" strokeWidth="1.3" />}
        </svg>
      );
    case 'PARAMETERS':
    case 'GCCOINCIDENT':
    case 'GCPARALLEL':
    case 'GCPERPENDICULAR':
    case 'GCTANGENT':
    case 'GCCONCENTRIC':
    case 'GCSYMMETRIC':
    case 'GCEQUAL':
    case 'GCFIX':
    case 'GCHORIZONTAL':
    case 'GCVERTICAL':
    case 'GCAUTOCONSTRAIN':
    case 'DCLINEAR':
    case 'DCALIGNED':
    case 'DCRADIUS':
    case 'DCANGULAR':
    case 'DELCON':
      return (
        <svg {...p}>
          <rect x="4" y="4" width="16" height="16" rx="2" stroke={command === 'DELCON' ? '#f87171' : '#38bdf8'} strokeWidth="1.4" fill="rgba(56,189,248,0.12)" />
          <text
            x="12"
            y="15"
            textAnchor="middle"
            fill={command === 'GCFIX' ? '#fbbf24' : '#e2e8f0'}
            fontSize="9"
            fontWeight="700"
            fontFamily="monospace"
          >
            {command === 'PARAMETERS'
              ? 'fx'
              : command === 'GCPARALLEL'
                ? '//'
                : command === 'GCPERPENDICULAR'
                  ? '⊥'
                  : command === 'GCEQUAL'
                    ? '='
                    : command === 'GCHORIZONTAL'
                      ? 'H'
                      : command === 'GCVERTICAL'
                        ? 'V'
                        : command === 'GCTANGENT'
                          ? 'T'
                          : command === 'GCCONCENTRIC'
                            ? '◎'
                            : command === 'GCFIX'
                              ? '⚓'
                              : command === 'DELCON'
                                ? '✕'
                                : 'D'}
          </text>
        </svg>
      );
    case 'COGOIMPORT':
      return (
        <svg {...p}>
          <circle cx="8" cy="14" r="2.2" fill="#34d399" />
          <circle cx="15" cy="8" r="2.2" fill="#38bdf8" />
          <circle cx="17" cy="16" r="2.2" fill="#fbbf24" />
          <path d="M8 14L15 8L17 16Z" stroke="#94a3b8" strokeWidth="1.1" strokeDasharray="2 1.5" />
        </svg>
      );
    case 'CIVILALIGNMENT':
      return (
        <svg {...p}>
          <path d="M3 18C9 18 11 6 21 6" stroke="#ef4444" strokeWidth="2" />
          <path d="M3 15.5C8 15.5 10 4 21 4" stroke="#38bdf8" strokeWidth="1.1" />
          <path d="M3 20.5C10 20.5 12 8.5 21 8.5" stroke="#38bdf8" strokeWidth="1.1" />
        </svg>
      );
    case 'CIVILPROFILE':
      return (
        <svg {...p}>
          <polyline points="3,14 8,10 14,13 21,8" stroke="#34d399" strokeWidth="1.7" />
          <line x1="3" y1="12" x2="21" y2="12" stroke="#f87171" strokeWidth="1.6" strokeDasharray="3 1.5" />
          <rect x="3" y="4" width="18" height="16" stroke="#94a3b8" strokeWidth="1" />
        </svg>
      );
    case 'TIN_SURFACE':
      return (
        <svg {...p}>
          <polygon points="3,18 11,5 21,17" stroke="#34d399" strokeWidth="1.5" fill="rgba(52,211,153,0.14)" />
          <line x1="11" y1="5" x2="12" y2="17" stroke="#2dd4bf" strokeWidth="1.2" />
          <line x1="7" y1="12" x2="16" y2="11" stroke="#38bdf8" strokeWidth="1.1" />
        </svg>
      );
    case 'CORRIDOR_3D':
      return (
        <svg {...p}>
          <path d="M2 19L8 6H16L22 19Z" stroke="#94a3b8" strokeWidth="1.4" fill="rgba(148,163,184,0.14)" />
          <line x1="9.5" y1="6" x2="6.5" y2="19" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="14.5" y1="6" x2="17.5" y2="19" stroke="#f59e0b" strokeWidth="1.6" />
          <line x1="8" y1="12" x2="16" y2="12" stroke="#cbd5e1" strokeWidth="1.3" />
        </svg>
      );
    case 'SAMPLE_WORLD3D':
      return (
        <svg {...p}>
          <path d="M3 16Q8 8 13 13T21 9" stroke="#34d399" strokeWidth="1.7" fill="none" />
          <path d="M3 20Q10 14 21 15" stroke="#38bdf8" strokeWidth="1.6" fill="none" />
          <circle cx="17" cy="6" r="2" fill="#fbbf24" />
        </svg>
      );
    case 'WORKSPACE_WORLD3D':
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="8.5" stroke="#38bdf8" strokeWidth="1.5" fill="rgba(56,189,248,0.12)" />
          <ellipse cx="12" cy="12" rx="4" ry="8.5" stroke="#34d399" strokeWidth="1.3" />
          <line x1="3.5" y1="12" x2="20.5" y2="12" stroke="#38bdf8" strokeWidth="1.3" />
        </svg>
      );
    case 'PUBLISH':
      return (
        <svg {...p}>
          <rect x="4" y="5" width="13" height="15" stroke="#94a3b8" strokeWidth="1.4" />
          <rect x="7" y="3" width="13" height="15" stroke="#38bdf8" strokeWidth="1.5" fill="#131924" />
          <line x1="10" y1="8" x2="17" y2="8" stroke="#f87171" strokeWidth="1.6" />
          <line x1="10" y1="12" x2="17" y2="12" stroke="#cbd5e1" strokeWidth="1.3" />
        </svg>
      );
    case 'CLOUDSYNC':
      return (
        <svg {...p}>
          <path d="M7 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.2 8.8 4 4 0 0 0 7 18z" stroke="#38bdf8" strokeWidth="1.6" fill="rgba(56,189,248,0.16)" />
        </svg>
      );
    default:
      return (
        <svg {...p}>
          <rect x="5" y="5" width="14" height="14" stroke="#94a3b8" strokeWidth="1.5" />
        </svg>
      );
  }
};
