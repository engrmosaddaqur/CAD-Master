import React from 'react';
import { CadToolIcon } from '../CadIcons';
import { CmdFileIcon, DwgFileIcon, DxfFileIcon } from './StudioFileIcons';
import {
  CmAreaIcon,
  CmCorridorIcon,
  CmDiffIcon,
  CmFitViewIcon,
  CmGridIcon,
  CmMeasureIcon,
  CmModel3DIcon,
  CmNavBarToggleIcon,
  CmNewFileIcon,
  CmOpenFileIcon,
  CmOrderAboveIcon,
  CmOrderBackIcon,
  CmOrderFrontIcon,
  CmOrderHatchBackIcon,
  CmOrderTextFrontIcon,
  CmOrderUnderIcon,
  CmOrderWipeoutBackIcon,
  CmOrthoIcon,
  CmPlatformIcon,
  CmPlotIcon,
  CmPolarIcon,
  CmPolylineIcon,
  CmRailIcon,
  CmRedoIcon,
  CmSelectIcon,
  CmSheetIcon,
  CmSnapIcon,
  CmSparkIcon,
  CmSplineIcon,
  CmUcsAtOriginIcon,
  CmUcsIconToggleIcon,
  CmUcsOriginIcon,
  CmUcsRotateNegIcon,
  CmUcsRotatePosIcon,
  CmUcsWorldIcon,
  CmUndoIcon,
  CmViewBackIcon,
  CmViewBottomIcon,
  CmViewCubeToggleIcon,
  CmViewFrontIcon,
  CmViewLeftIcon,
  CmViewNeIsoIcon,
  CmViewNwIsoIcon,
  CmViewRightIcon,
  CmViewSeIsoIcon,
  CmViewSwIsoIcon,
  CmViewTopIcon,
  CmVs2dWireIcon,
  CmVs3dWireIcon,
  CmVsConceptualIcon,
  CmVsHiddenIcon,
  CmVsRealisticIcon,
  CmVsShadedEdgesIcon,
  CmVsShadedIcon,
  CmVsSketchyIcon,
  CmVsXrayIcon,
  CmZoomAllIcon,
  CmZoomCenterIcon,
  CmZoomObjectIcon,
  CmZoomRealtimeIcon,
  CmZoomScaleIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import {
  resolveDynamicToolbarContext,
  type DynamicEntitySummary,
} from '../../engine/dynamicToolbar';
import type { StudioDockItemId } from '../../engine/studioDocking';
import type { RailToolModalId } from '../RailToolsModal';
import type { PlatformHubTab } from './StudioPlatformHub';

export type StudioToolbarItemId =
  | 'tb_standard'
  | 'tb_draw'
  | 'tb_modify'
  | 'tb_dimension'
  | 'tb_annotate'
  | 'tb_layers'
  | 'tb_blocks'
  | 'tb_view'
  | 'tb_zoom'
  | 'tb_ucs'
  | 'tb_visual'
  | 'tb_draworder'
  | 'tb_styles'
  | 'tb_layout'
  | 'tb_constraints'
  | 'tb_selection'
  | 'tb_inquiry'
  | 'tb_solid3d'
  | 'tb_engineering'
  | 'tb_dynamic';

export type StudioToolbarPresetId = 'core' | 'all' | 'dynamic_only' | 'minimal';

export type StudioViewPresetKey =
  | 'top'
  | 'bottom'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'sw'
  | 'se'
  | 'ne'
  | 'nw';

export type StudioZoomActionKey = 'all' | 'center' | 'scale' | 'object' | 'realtime';

export type StudioUcsActionKey =
  | 'world'
  | 'origin'
  | 'rot_pos'
  | 'rot_neg'
  | 'toggle_icon'
  | 'toggle_origin';

export type StudioDrawOrderKey =
  | 'front'
  | 'back'
  | 'above'
  | 'under'
  | 'text_front'
  | 'hatch_back'
  | 'wipeout_back';

export const UNIVERSAL_TOOLBAR_IDS: StudioToolbarItemId[] = [
  'tb_standard',
  'tb_draw',
  'tb_modify',
  'tb_dimension',
  'tb_annotate',
  'tb_layers',
  'tb_blocks',
  'tb_view',
  'tb_zoom',
  'tb_ucs',
  'tb_visual',
  'tb_draworder',
  'tb_styles',
  'tb_layout',
  'tb_constraints',
  'tb_selection',
  'tb_inquiry',
  'tb_solid3d',
  'tb_engineering',
  'tb_dynamic',
];

export const CORE_UNIVERSAL_TOOLBAR_IDS: StudioToolbarItemId[] = [
  'tb_standard',
  'tb_draw',
  'tb_modify',
  'tb_dimension',
  'tb_dynamic',
];

interface ToolbarToolDef {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  command?: CadCommandId;
  active?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
  onRun?: () => void;
}

export interface StudioToolbarActions {
  activeCommand: CadCommandId | null;
  canUndo: boolean;
  canRedo: boolean;
  selectedEntities?: DynamicEntitySummary[];
  gridOn?: boolean;
  orthoOn?: boolean;
  osnapOn?: boolean;
  polarOn?: boolean;
  visualStyle2d?: string;
  visualStyle3d?: string;
  ucsIconVisible?: boolean;
  ucsIconAtOrigin?: boolean;
  viewCubeVisible?: boolean;
  navBarVisible?: boolean;
  onToggleSetting?: (key: 'grid' | 'ortho' | 'osnap' | 'polar') => void;
  onOpenUnits?: () => void;
  onOpenSettings?: () => void;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onClearSelection: () => void;
  onNewFile: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onSaveCmdFile: () => void;
  onExportDxf: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenPlot: () => void;
  onOpenMultiViewport: () => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenPlatformHub: (tab: PlatformHubTab) => void;
  onSetViewPreset?: (preset: StudioViewPresetKey) => void;
  onZoomAction?: (action: StudioZoomActionKey) => void;
  onUcsAction?: (action: StudioUcsActionKey) => void;
  onSetVisualStyle2d?: (style: string) => void;
  onSetVisualStyle3d?: (style: string) => void;
  onToggleViewCube?: () => void;
  onToggleNavBar?: () => void;
  onApplyDrawOrder?: (mode: StudioDrawOrderKey) => void;
}

export function isStudioToolbarId(id: StudioDockItemId): id is StudioToolbarItemId {
  return UNIVERSAL_TOOLBAR_IDS.includes(id as StudioToolbarItemId);
}

const iconFor = (command: CadCommandId, size = 16): React.ReactNode => (
  <CadToolIcon command={command} size={size} />
);

function buildStaticTools(
  toolbarId: Exclude<StudioToolbarItemId, 'tb_dynamic'>,
  actions: StudioToolbarActions
): ToolbarToolDef[] {
  switch (toolbarId) {
    case 'tb_standard':
      return [
        { id: 'std-new', label: 'New Drawing (.dwg)', hint: 'Ctrl+N', icon: <CmNewFileIcon size={15} />, onRun: actions.onNewFile },
        { id: 'std-open', label: 'Open / Import (.dwg, .cmd, .dxf)', hint: 'Ctrl+O', icon: <CmOpenFileIcon size={15} />, onRun: actions.onOpenFile },
        { id: 'std-dwg', label: 'Save (.dwg Default)', hint: 'Ctrl+S', icon: <DwgFileIcon size={16} />, onRun: actions.onSaveFile },
        { id: 'std-cmd', label: 'Save CAD MASTER (.cmd)', icon: <CmdFileIcon size={16} />, onRun: actions.onSaveCmdFile },
        { id: 'std-dxf', label: 'Export DXF', icon: <DxfFileIcon size={16} />, onRun: actions.onExportDxf },
        { id: 'std-undo', label: 'Undo', hint: 'Ctrl+Z', icon: <CmUndoIcon size={15} />, disabled: !actions.canUndo, dividerBefore: true, onRun: actions.onUndo },
        { id: 'std-redo', label: 'Redo', hint: 'Ctrl+Y', icon: <CmRedoIcon size={15} />, disabled: !actions.canRedo, onRun: actions.onRedo },
        { id: 'std-sel', label: 'Select / Clear Active Tool', hint: 'Esc', icon: <CmSelectIcon size={15} />, dividerBefore: true, onRun: actions.onClearSelection },
        { id: 'std-ma', label: 'Match Properties', hint: 'MA', icon: iconFor('MATCHPROP'), command: 'MATCHPROP' },
        { id: 'std-dist', label: 'Measure Distance', hint: 'DI', icon: <CmMeasureIcon size={15} />, command: 'DIST' },
        { id: 'std-area', label: 'Measure Area', hint: 'AA', icon: <CmAreaIcon size={15} />, command: 'AREA' },
        { id: 'std-fit', label: 'Zoom Extents', hint: 'ZE', icon: <CmFitViewIcon size={15} />, command: 'ZOOM_EXTENTS' },
        { id: 'std-plot', label: 'Plot / PDF', hint: 'Ctrl+P', icon: <CmPlotIcon size={15} />, dividerBefore: true, onRun: actions.onOpenPlot },
        { id: 'std-diff', label: 'Drawing Diff', icon: <CmDiffIcon size={15} />, onRun: () => actions.onOpenPlatformHub('diff') },
        { id: 'std-hub', label: 'Workspace Hub (Perf / GIS / Macros)', icon: <CmPlatformIcon size={15} />, onRun: () => actions.onOpenPlatformHub('performance') },
      ];

    case 'tb_draw':
      return [
        { id: 'dr-line', label: 'Line', hint: 'L', icon: iconFor('LINE'), command: 'LINE' },
        { id: 'dr-pl', label: 'Polyline', hint: 'PL', icon: iconFor('PLINE'), command: 'PLINE' },
        { id: 'dr-3dpl', label: '3D Polyline', hint: '3P', icon: iconFor('3DPOLY'), command: '3DPOLY' },
        { id: 'dr-xl', label: 'Construction Line', hint: 'XL', icon: iconFor('XLINE'), command: 'XLINE' },
        { id: 'dr-ray', label: 'Ray', hint: 'RAY', icon: iconFor('RAY'), command: 'RAY' },
        { id: 'dr-ml', label: 'Multiline', hint: 'ML', icon: iconFor('MLINE'), command: 'MLINE' },
        { id: 'dr-rect', label: 'Rectangle', hint: 'REC', icon: iconFor('RECTANG'), dividerBefore: true, command: 'RECTANG' },
        { id: 'dr-pol', label: 'Polygon', hint: 'POL', icon: iconFor('POLYGON'), command: 'POLYGON' },
        { id: 'dr-cir', label: 'Circle', hint: 'C', icon: iconFor('CIRCLE'), command: 'CIRCLE' },
        { id: 'dr-arc', label: 'Arc', hint: 'A', icon: iconFor('ARC'), command: 'ARC' },
        { id: 'dr-ell', label: 'Ellipse', hint: 'EL', icon: iconFor('ELLIPSE'), command: 'ELLIPSE' },
        { id: 'dr-don', label: 'Donut Ring', hint: 'DO', icon: iconFor('DONUT'), command: 'DONUT' },
        { id: 'dr-spl', label: 'Spline Curve', hint: 'SPL', icon: iconFor('SPLINE'), command: 'SPLINE' },
        { id: 'dr-sol', label: '2D Solid Fill', hint: 'SO', icon: iconFor('SOLID'), command: 'SOLID' },
        { id: 'dr-hlx', label: 'Helix Spiral', hint: 'HELIX', icon: iconFor('HELIX'), command: 'HELIX' },
        { id: 'dr-pt', label: 'Point Node', hint: 'PO', icon: iconFor('POINT'), dividerBefore: true, command: 'POINT' },
        { id: 'dr-div', label: 'Divide Segments', hint: 'DIV', icon: iconFor('DIVIDE'), command: 'DIVIDE' },
        { id: 'dr-mea', label: 'Measure Intervals', hint: 'ME', icon: iconFor('MEASURE'), command: 'MEASURE' },
        { id: 'dr-hatch', label: 'Hatch Pattern', hint: 'H', icon: iconFor('HATCH'), dividerBefore: true, command: 'HATCH' },
        { id: 'dr-grad', label: 'Gradient Fill', hint: 'GD', icon: iconFor('GRADIENT'), command: 'GRADIENT' },
        { id: 'dr-bo', label: 'Boundary Loop', hint: 'BO', icon: iconFor('BOUNDARY'), command: 'BOUNDARY' },
        { id: 'dr-reg', label: 'Region', hint: 'REG', icon: iconFor('REGION'), command: 'REGION' },
        { id: 'dr-rc', label: 'Revision Cloud', hint: 'REVCLOUD', icon: iconFor('REVCLOUD'), dividerBefore: true, command: 'REVCLOUD' },
        { id: 'dr-wp', label: 'Wipeout Mask', icon: iconFor('WIPEOUT'), command: 'WIPEOUT' },
        { id: 'dr-tbl', label: 'Table', hint: 'TB', icon: iconFor('TABLE'), command: 'TABLE' },
        { id: 'dr-txt', label: 'Single-Line Text', hint: 'T', icon: iconFor('TEXT'), dividerBefore: true, command: 'TEXT' },
        { id: 'dr-mt', label: 'Multiline Text', hint: 'MT', icon: iconFor('MTEXT'), command: 'MTEXT' },
        { id: 'dr-blk', label: 'Create Block', hint: 'B', icon: iconFor('BLOCK'), command: 'BLOCK' },
        { id: 'dr-ins', label: 'Insert Block', hint: 'I', icon: iconFor('INSERT'), command: 'INSERT' },
      ];

    case 'tb_modify':
      return [
        { id: 'md-mv', label: 'Move', hint: 'M', icon: iconFor('MOVE'), command: 'MOVE' },
        { id: 'md-co', label: 'Copy', hint: 'CO', icon: iconFor('COPY'), command: 'COPY' },
        { id: 'md-ro', label: 'Rotate', hint: 'RO', icon: iconFor('ROTATE'), command: 'ROTATE' },
        { id: 'md-sc', label: 'Scale', hint: 'SC', icon: iconFor('SCALE'), command: 'SCALE' },
        { id: 'md-mi', label: 'Mirror', hint: 'MI', icon: iconFor('MIRROR'), command: 'MIRROR' },
        { id: 'md-off', label: 'Offset', hint: 'O', icon: iconFor('OFFSET'), dividerBefore: true, command: 'OFFSET' },
        { id: 'md-ar', label: 'Rectangular Array', hint: 'AR', icon: iconFor('ARRAY'), command: 'ARRAY' },
        { id: 'md-arp', label: 'Polar Array', hint: 'ARRAYPOLAR', icon: iconFor('ARRAYPOLAR'), command: 'ARRAYPOLAR' },
        { id: 'md-arpt', label: 'Path Array', hint: 'ARRAYPATH', icon: iconFor('ARRAYPATH'), command: 'ARRAYPATH' },
        { id: 'md-tr', label: 'Trim', hint: 'TR', icon: iconFor('TRIM'), dividerBefore: true, command: 'TRIM' },
        { id: 'md-ex', label: 'Extend', hint: 'EX', icon: iconFor('EXTEND'), command: 'EXTEND' },
        { id: 'md-fil', label: 'Fillet Corner', hint: 'F', icon: iconFor('FILLET'), command: 'FILLET' },
        { id: 'md-cha', label: 'Chamfer Bevel', hint: 'CHA', icon: iconFor('CHAMFER'), command: 'CHAMFER' },
        { id: 'md-bld', label: 'Blend Curves', hint: 'BLEND', icon: iconFor('BLEND'), command: 'BLEND' },
        { id: 'md-str', label: 'Stretch', hint: 'S', icon: iconFor('STRETCH'), command: 'STRETCH' },
        { id: 'md-len', label: 'Lengthen', hint: 'LEN', icon: iconFor('LENGTHEN'), command: 'LENGTHEN' },
        { id: 'md-brk', label: 'Break', hint: 'BR', icon: iconFor('BREAK'), dividerBefore: true, command: 'BREAK' },
        { id: 'md-bap', label: 'Break at Point', icon: iconFor('BREAKATPOINT'), command: 'BREAKATPOINT' },
        { id: 'md-j', label: 'Join', hint: 'J', icon: iconFor('JOIN'), command: 'JOIN' },
        { id: 'md-pe', label: 'Edit Polyline', hint: 'PE', icon: iconFor('PEDIT'), command: 'PEDIT' },
        { id: 'md-spe', label: 'Edit Spline', hint: 'SPE', icon: iconFor('SPLINEDIT'), command: 'SPLINEDIT' },
        { id: 'md-rev', label: 'Reverse Direction', icon: iconFor('REVERSE'), command: 'REVERSE' },
        { id: 'md-xp', label: 'Explode', hint: 'X', icon: iconFor('EXPLODE'), command: 'EXPLODE' },
        { id: 'md-al', label: 'Align', hint: 'AL', icon: iconFor('ALIGN'), command: 'ALIGN' },
        { id: 'md-ma', label: 'Match Properties', hint: 'MA', icon: iconFor('MATCHPROP'), dividerBefore: true, command: 'MATCHPROP' },
        { id: 'md-sbl', label: 'Set ByLayer', icon: iconFor('SETBYLAYER'), command: 'SETBYLAYER' },
        { id: 'md-ok', label: 'Overkill (Clean Duplicates)', icon: iconFor('OVERKILL'), command: 'OVERKILL' },
        { id: 'md-flt', label: 'Flatten to Z=0', icon: iconFor('FLATTEN'), command: 'FLATTEN' },
        { id: 'md-er', label: 'Erase', hint: 'E', icon: iconFor('ERASE'), command: 'ERASE' },
      ];

    case 'tb_dimension':
      return [
        { id: 'dm-dli', label: 'Linear Dimension', hint: 'DLI', icon: iconFor('DIMLINEAR'), command: 'DIMLINEAR' },
        { id: 'dm-dal', label: 'Aligned Dimension', hint: 'DAL', icon: iconFor('DIMALIGNED'), command: 'DIMALIGNED' },
        { id: 'dm-dan', label: 'Angular Dimension', hint: 'DAN', icon: iconFor('DIMANGULAR'), command: 'DIMANGULAR' },
        { id: 'dm-dra', label: 'Radius Dimension', hint: 'DRA', icon: iconFor('DIMRADIUS'), command: 'DIMRADIUS' },
        { id: 'dm-ddi', label: 'Diameter Dimension', hint: 'DDI', icon: iconFor('DIMDIAMETER'), command: 'DIMDIAMETER' },
        { id: 'dm-dar', label: 'Arc Length Dimension', hint: 'DAR', icon: iconFor('DIMARC'), command: 'DIMARC' },
        { id: 'dm-djo', label: 'Jogged Radius Dimension', icon: iconFor('DIMJOGGED'), command: 'DIMJOGGED' },
        { id: 'dm-dor', label: 'Ordinate Dimension', hint: 'DOR', icon: iconFor('DIMORDINATE'), command: 'DIMORDINATE' },
        { id: 'dm-dco', label: 'Continue Dimension', hint: 'DCO', icon: iconFor('DIMCONTINUE'), dividerBefore: true, command: 'DIMCONTINUE' },
        { id: 'dm-dba', label: 'Baseline Dimension', hint: 'DBA', icon: iconFor('DIMBASELINE'), command: 'DIMBASELINE' },
        { id: 'dm-cm', label: 'Center Mark', hint: 'CM', icon: iconFor('CENTERMARK'), dividerBefore: true, command: 'CENTERMARK' },
        { id: 'dm-cl', label: 'Centerline', hint: 'CL', icon: iconFor('CENTERLINE'), command: 'CENTERLINE' },
        { id: 'dm-ld', label: 'Quick Leader', hint: 'LE', icon: iconFor('LEADER'), command: 'LEADER' },
        { id: 'dm-mld', label: 'Multileader', hint: 'MLD', icon: iconFor('MLEADER'), command: 'MLEADER' },
        { id: 'dm-tol', label: 'Tolerance (GD&T)', hint: 'TOL', icon: iconFor('TOLERANCE'), dividerBefore: true, command: 'TOLERANCE' },
        { id: 'dm-dsp', label: 'Adjust Dim Space', icon: iconFor('DIMSPACE'), command: 'DIMSPACE' },
        { id: 'dm-dbr', label: 'Dimension Break', icon: iconFor('DIMBREAK'), command: 'DIMBREAK' },
        { id: 'dm-obl', label: 'Oblique Dimension', icon: iconFor('DIMEDIT_OBLIQUE'), command: 'DIMEDIT_OBLIQUE' },
        { id: 'dm-ins', label: 'Dimension Inspect', icon: iconFor('DIMINSPECT'), command: 'DIMINSPECT' },
        { id: 'dm-rea', label: 'Reassociate Dimension', icon: iconFor('DIMREASSOC'), command: 'DIMREASSOC' },
        { id: 'dm-dst', label: 'Dimension Style Manager', hint: 'D', icon: iconFor('DIMSTYLE'), dividerBefore: true, command: 'DIMSTYLE' },
      ];

    case 'tb_annotate':
      return [
        { id: 'an-t', label: 'Single-Line Text', hint: 'T', icon: iconFor('TEXT'), command: 'TEXT' },
        { id: 'an-mt', label: 'Multiline Text', hint: 'MT', icon: iconFor('MTEXT'), command: 'MTEXT' },
        { id: 'an-ed', label: 'Edit Text', hint: 'ED', icon: iconFor('TEXTEDIT'), command: 'TEXTEDIT' },
        { id: 'an-at', label: 'Arc Aligned Text', icon: iconFor('ARCTEXT'), command: 'ARCTEXT' },
        { id: 'an-tc', label: 'Text Case', icon: iconFor('TCASE'), command: 'TCASE' },
        { id: 'an-tm', label: 'Text Mask', icon: iconFor('TEXTMASK'), command: 'TEXTMASK' },
        { id: 'an-tj', label: 'Text Justify', icon: iconFor('TJUST'), command: 'TJUST' },
        { id: 'an-t2m', label: 'Convert Text to MText', icon: iconFor('TXT2MTXT'), command: 'TXT2MTXT' },
        { id: 'an-ld', label: 'Quick Leader', hint: 'LE', icon: iconFor('LEADER'), dividerBefore: true, command: 'LEADER' },
        { id: 'an-mld', label: 'Multileader', hint: 'MLD', icon: iconFor('MLEADER'), command: 'MLEADER' },
        { id: 'an-ald', label: 'Add Leader', icon: iconFor('ADD_LEADER'), command: 'ADD_LEADER' },
        { id: 'an-rld', label: 'Remove Leader', icon: iconFor('REMOVE_LEADER'), command: 'REMOVE_LEADER' },
        { id: 'an-algn', label: 'Align Multileaders', icon: iconFor('MLEADER_ALIGN'), command: 'MLEADER_ALIGN' },
        { id: 'an-col', label: 'Collect Multileaders', icon: iconFor('MLEADER_COLLECT'), command: 'MLEADER_COLLECT' },
        { id: 'an-tbl', label: 'Insert Table', hint: 'TB', icon: iconFor('TABLE'), dividerBefore: true, command: 'TABLE' },
        { id: 'an-ted', label: 'Edit Table', icon: iconFor('TABLEEDIT'), command: 'TABLEEDIT' },
        { id: 'an-fld', label: 'Insert Field', icon: iconFor('FIELD'), command: 'FIELD' },
        { id: 'an-h', label: 'Hatch Fill', hint: 'H', icon: iconFor('HATCH'), dividerBefore: true, command: 'HATCH' },
        { id: 'an-he', label: 'Edit Hatch', hint: 'HE', icon: iconFor('HATCHEDIT'), command: 'HATCHEDIT' },
        { id: 'an-st', label: 'Text Styles', hint: 'ST', icon: iconFor('STYLE'), dividerBefore: true, command: 'STYLE' },
        { id: 'an-mls', label: 'Multileader Styles', hint: 'MLS', icon: iconFor('MLEADERSTYLE'), command: 'MLEADERSTYLE' },
        { id: 'an-ts', label: 'Table Styles', icon: iconFor('TABLESTYLE'), command: 'TABLESTYLE' },
        { id: 'an-sc', label: 'Annotative Scale', icon: iconFor('CANNOSCALE'), command: 'CANNOSCALE' },
      ];

    case 'tb_layers':
      return [
        { id: 'ly-mgr', label: 'Layer Properties Manager', hint: 'LA', icon: iconFor('LAYER'), command: 'LAYER' },
        { id: 'ly-st', label: 'Layer States Manager', icon: iconFor('LAYERSTATE'), command: 'LAYERSTATE' },
        { id: 'ly-iso', label: 'Isolate Layer', icon: iconFor('LAYISO'), command: 'LAYISO' },
        { id: 'ly-uniso', label: 'Unisolate Layer', icon: iconFor('LAYUNISO'), command: 'LAYUNISO' },
        { id: 'ly-frz', label: 'Freeze Layer', icon: iconFor('LAYFRZ'), command: 'LAYFRZ' },
        { id: 'ly-off', label: 'Turn Layer Off', icon: iconFor('LAYOFF'), command: 'LAYOFF' },
        { id: 'ly-on', label: 'Turn All Layers On', icon: iconFor('LAYON'), command: 'LAYON' },
        { id: 'ly-thw', label: 'Thaw All Layers', icon: iconFor('LAYTHW'), command: 'LAYTHW' },
        { id: 'ly-lck', label: 'Lock Layer', icon: iconFor('LAYLCK'), dividerBefore: true, command: 'LAYLCK' },
        { id: 'ly-ulk', label: 'Unlock Layer', icon: iconFor('LAYULK'), command: 'LAYULK' },
        { id: 'ly-mcur', label: 'Make Object Layer Current', icon: iconFor('LAYMCUR'), command: 'LAYMCUR' },
        { id: 'ly-cur', label: 'Move to Current Layer', icon: iconFor('LAYCUR'), command: 'LAYCUR' },
        { id: 'ly-pr', label: 'Properties Inspector', hint: 'PR', icon: iconFor('PROPERTIES'), dividerBefore: true, command: 'PROPERTIES' },
        { id: 'ly-ma', label: 'Match Properties', hint: 'MA', icon: iconFor('MATCHPROP'), command: 'MATCHPROP' },
        { id: 'ly-col', label: 'Object Color', icon: iconFor('COLOR'), command: 'COLOR' },
        { id: 'ly-lt', label: 'Linetype Manager', icon: iconFor('LTYPE'), command: 'LTYPE' },
        { id: 'ly-lw', label: 'Lineweight', icon: iconFor('LWEIGHT'), command: 'LWEIGHT' },
        { id: 'ly-tr', label: 'Transparency', icon: iconFor('CETRANSPARENCY'), command: 'CETRANSPARENCY' },
        { id: 'ly-grp', label: 'Group', hint: 'G', icon: iconFor('GROUP'), dividerBefore: true, command: 'GROUP' },
        { id: 'ly-ungrp', label: 'Ungroup', icon: iconFor('UNGROUP'), command: 'UNGROUP' },
      ];

    case 'tb_blocks':
      return [
        { id: 'bk-new', label: 'Create Block Definition', hint: 'B', icon: iconFor('BLOCK'), command: 'BLOCK' },
        { id: 'bk-ins', label: 'Insert Block', hint: 'I', icon: iconFor('INSERT'), command: 'INSERT' },
        { id: 'bk-edit', label: 'Block Editor', hint: 'BE', icon: iconFor('BEDIT'), command: 'BEDIT' },
        { id: 'bk-ref', label: 'Edit Reference In-Place', icon: iconFor('REFEDIT'), command: 'REFEDIT' },
        { id: 'bk-wb', label: 'Write Block to File', hint: 'W', icon: iconFor('WBLOCK'), command: 'WBLOCK' },
        { id: 'bk-att', label: 'Define Attribute', hint: 'ATT', icon: iconFor('ATTDEF'), dividerBefore: true, command: 'ATTDEF' },
        { id: 'bk-eatt', label: 'Edit Attributes', icon: iconFor('EATTEDIT'), command: 'EATTEDIT' },
        { id: 'bk-bst', label: 'Burst Block Attributes', icon: iconFor('BURST'), command: 'BURST' },
        { id: 'bk-xref', label: 'External References (XREF)', hint: 'XR', icon: iconFor('XREF'), dividerBefore: true, command: 'XREF' },
        { id: 'bk-dwg', label: 'Attach DWG Reference', icon: iconFor('DWGATTACH'), command: 'DWGATTACH' },
        { id: 'bk-pdf', label: 'Attach PDF Underlay', icon: iconFor('PDFATTACH'), command: 'PDFATTACH' },
        { id: 'bk-img', label: 'Attach Raster Image', icon: iconFor('IMAGEATTACH'), command: 'IMAGEATTACH' },
        { id: 'bk-fld', label: 'Insert Field', icon: iconFor('FIELD'), dividerBefore: true, command: 'FIELD' },
        { id: 'bk-hyp', label: 'Insert Hyperlink', icon: iconFor('HYPERLINK'), command: 'HYPERLINK' },
      ];

    case 'tb_view':
      return [
        { id: 'vw-top', label: 'Top Plan View', icon: <CmViewTopIcon size={15} />, onRun: () => (actions.onSetViewPreset ? actions.onSetViewPreset('top') : actions.onExecuteCommand('3DPLAN')) },
        { id: 'vw-bot', label: 'Bottom View', icon: <CmViewBottomIcon size={15} />, onRun: () => actions.onSetViewPreset?.('bottom') },
        { id: 'vw-frt', label: 'Front View', icon: <CmViewFrontIcon size={15} />, onRun: () => actions.onSetViewPreset?.('front') },
        { id: 'vw-bck', label: 'Back View', icon: <CmViewBackIcon size={15} />, onRun: () => actions.onSetViewPreset?.('back') },
        { id: 'vw-lft', label: 'Left View', icon: <CmViewLeftIcon size={15} />, onRun: () => actions.onSetViewPreset?.('left') },
        { id: 'vw-rgt', label: 'Right View', icon: <CmViewRightIcon size={15} />, onRun: () => actions.onSetViewPreset?.('right') },
        { id: 'vw-sw', label: 'SW Isometric View', icon: <CmViewSwIsoIcon size={15} />, dividerBefore: true, onRun: () => actions.onSetViewPreset?.('sw') },
        { id: 'vw-se', label: 'SE Isometric View', icon: <CmViewSeIsoIcon size={15} />, onRun: () => actions.onSetViewPreset?.('se') },
        { id: 'vw-ne', label: 'NE Isometric View', icon: <CmViewNeIsoIcon size={15} />, onRun: () => actions.onSetViewPreset?.('ne') },
        { id: 'vw-nw', label: 'NW Isometric View', icon: <CmViewNwIsoIcon size={15} />, onRun: () => actions.onSetViewPreset?.('nw') },
        { id: 'vw-orb', label: '3D Orbit', icon: iconFor('3DORBIT'), dividerBefore: true, command: '3DORBIT' },
        { id: 'vw-cam', label: 'Camera', icon: iconFor('CAMERA'), command: 'CAMERA' },
        { id: 'vw-wlk', label: 'Walk Mode', icon: iconFor('WALK'), command: 'WALK' },
        { id: 'vw-fly', label: 'Fly Mode', icon: iconFor('FLY'), command: 'FLY' },
        { id: 'vw-mgr', label: 'Named Views Manager', hint: 'V', icon: iconFor('VIEW'), dividerBefore: true, command: 'VIEW' },
        { id: 'vw-prev', label: 'Previous View', icon: iconFor('VIEW_PREV'), command: 'VIEW_PREV' },
        { id: 'vw-next', label: 'Next View', icon: iconFor('VIEW_NEXT'), command: 'VIEW_NEXT' },
        { id: 'vw-re', label: 'Regenerate Drawing', hint: 'RE', icon: iconFor('REGEN'), dividerBefore: true, command: 'REGEN' },
        { id: 'vw-rd', label: 'Redraw Canvas', icon: iconFor('REDRAW'), command: 'REDRAW' },
        { id: 'vw-cs', label: 'Clean Screen', icon: iconFor('CLEANSCREEN'), command: 'CLEANSCREEN' },
      ];

    case 'tb_zoom':
      return [
        { id: 'zm-pan', label: 'Pan Realtime', hint: 'P', icon: iconFor('PAN'), command: 'PAN' },
        { id: 'zm-rt', label: 'Zoom Realtime', icon: <CmZoomRealtimeIcon size={15} />, onRun: () => (actions.onZoomAction ? actions.onZoomAction('realtime') : actions.onExecuteCommand('PAN')) },
        { id: 'zm-win', label: 'Zoom Window', hint: 'ZW', icon: iconFor('ZOOM_WINDOW'), dividerBefore: true, command: 'ZOOM_WINDOW' },
        { id: 'zm-ext', label: 'Zoom Extents', hint: 'ZE', icon: iconFor('ZOOM_EXTENTS'), command: 'ZOOM_EXTENTS' },
        { id: 'zm-all', label: 'Zoom All', hint: 'ZA', icon: <CmZoomAllIcon size={15} />, onRun: () => (actions.onZoomAction ? actions.onZoomAction('all') : actions.onExecuteCommand('ZOOM_EXTENTS')) },
        { id: 'zm-cen', label: 'Zoom Center', icon: <CmZoomCenterIcon size={15} />, onRun: () => actions.onZoomAction?.('center') },
        { id: 'zm-scl', label: 'Zoom Scale (1:100)', icon: <CmZoomScaleIcon size={15} />, onRun: () => actions.onZoomAction?.('scale') },
        { id: 'zm-obj', label: 'Zoom Object (Selected)', icon: <CmZoomObjectIcon size={15} />, onRun: () => actions.onZoomAction?.('object') },
        { id: 'zm-in', label: 'Zoom In', hint: 'ZI', icon: iconFor('ZOOM_IN'), dividerBefore: true, command: 'ZOOM_IN' },
        { id: 'zm-out', label: 'Zoom Out', hint: 'ZO', icon: iconFor('ZOOM_OUT'), command: 'ZOOM_OUT' },
        { id: 'zm-prev', label: 'Zoom Previous', icon: iconFor('VIEW_PREV'), dividerBefore: true, command: 'VIEW_PREV' },
        { id: 'zm-next', label: 'Zoom Next', icon: iconFor('VIEW_NEXT'), command: 'VIEW_NEXT' },
        { id: 'zm-rd', label: 'Redraw', icon: iconFor('REDRAW'), dividerBefore: true, command: 'REDRAW' },
        { id: 'zm-ra', label: 'Regen All', icon: iconFor('REGENALL'), command: 'REGENALL' },
      ];

    case 'tb_ucs':
      return [
        { id: 'ucs-w', label: 'World UCS (WCS)', icon: <CmUcsWorldIcon size={15} />, onRun: () => actions.onUcsAction?.('world') },
        { id: 'ucs-o', label: 'UCS Origin / Pick Point', hint: 'UCS', icon: <CmUcsOriginIcon size={15} />, onRun: () => (actions.onUcsAction ? actions.onUcsAction('origin') : actions.onExecuteCommand('UCS')) },
        { id: 'ucs-zp', label: 'Rotate UCS Z +90°', icon: <CmUcsRotatePosIcon size={15} />, dividerBefore: true, onRun: () => actions.onUcsAction?.('rot_pos') },
        { id: 'ucs-zn', label: 'Rotate UCS Z -90°', icon: <CmUcsRotateNegIcon size={15} />, onRun: () => actions.onUcsAction?.('rot_neg') },
        { id: 'ucs-mgr', label: 'UCS Manager', icon: iconFor('UCSMAN'), dividerBefore: true, command: 'UCSMAN' },
        { id: 'ucs-ico', label: 'Toggle UCS Icon Visibility', icon: <CmUcsIconToggleIcon size={15} />, active: actions.ucsIconVisible !== false, onRun: () => actions.onUcsAction?.('toggle_icon') },
        { id: 'ucs-org', label: 'Toggle UCS Icon at Origin', icon: <CmUcsAtOriginIcon size={15} />, active: Boolean(actions.ucsIconAtOrigin), onRun: () => actions.onUcsAction?.('toggle_origin') },
        { id: 'ucs-geo', label: 'Geographic Location', icon: iconFor('GEOGRAPHICLOCATION'), dividerBefore: true, command: 'GEOGRAPHICLOCATION' },
      ];

    case 'tb_visual':
      return [
        { id: 'vs-2dw', label: '2D Wireframe', icon: <CmVs2dWireIcon size={15} />, active: (actions.visualStyle2d || '2d_wireframe') === '2d_wireframe', onRun: () => actions.onSetVisualStyle2d?.('2d_wireframe') },
        { id: 'vs-3dw', label: '3D Wireframe', icon: <CmVs3dWireIcon size={15} />, active: actions.visualStyle3d === 'wireframe_3d', onRun: () => actions.onSetVisualStyle3d?.('wireframe_3d') },
        { id: 'vs-hid', label: 'Hidden Line', icon: <CmVsHiddenIcon size={15} />, active: actions.visualStyle3d === 'hidden_3d', onRun: () => actions.onSetVisualStyle3d?.('hidden_3d') },
        { id: 'vs-con', label: 'Conceptual', icon: <CmVsConceptualIcon size={15} />, active: actions.visualStyle3d === 'conceptual', onRun: () => actions.onSetVisualStyle3d?.('conceptual') },
        { id: 'vs-rea', label: 'Realistic', icon: <CmVsRealisticIcon size={15} />, active: actions.visualStyle3d === 'realistic', onRun: () => actions.onSetVisualStyle3d?.('realistic') },
        { id: 'vs-shd', label: 'Shaded', icon: <CmVsShadedIcon size={15} />, active: actions.visualStyle3d === 'shaded', onRun: () => actions.onSetVisualStyle3d?.('shaded') },
        { id: 'vs-she', label: 'Shaded with Edges', icon: <CmVsShadedEdgesIcon size={15} />, active: actions.visualStyle3d === 'shaded_edges', onRun: () => actions.onSetVisualStyle3d?.('shaded_edges') },
        { id: 'vs-xry', label: 'X-Ray', icon: <CmVsXrayIcon size={15} />, active: actions.visualStyle3d === 'xray', onRun: () => actions.onSetVisualStyle3d?.('xray') },
        { id: 'vs-skt', label: 'Sketchy', icon: <CmVsSketchyIcon size={15} />, active: actions.visualStyle2d === 'sketch', onRun: () => actions.onSetVisualStyle2d?.('sketch') },
        { id: 'vs-hi', label: 'Hide Lines', icon: iconFor('HIDE'), dividerBefore: true, command: 'HIDE' },
        { id: 'vs-ren', label: 'Render View', icon: iconFor('RENDER'), command: 'RENDER' },
        { id: 'vs-mgr', label: 'Visual Styles Manager', icon: iconFor('VISUALSTYLES'), command: 'VISUALSTYLES' },
        { id: 'vs-cub', label: 'Toggle ViewCube', icon: <CmViewCubeToggleIcon size={15} />, dividerBefore: true, active: actions.viewCubeVisible !== false, onRun: actions.onToggleViewCube },
        { id: 'vs-nav', label: 'Toggle Navigation Bar', icon: <CmNavBarToggleIcon size={15} />, active: actions.navBarVisible !== false, onRun: actions.onToggleNavBar },
      ];

    case 'tb_draworder':
      return [
        { id: 'do-fr', label: 'Bring to Front', icon: <CmOrderFrontIcon size={15} />, onRun: () => (actions.onApplyDrawOrder ? actions.onApplyDrawOrder('front') : actions.onExecuteCommand('DRAWORDER')) },
        { id: 'do-bk', label: 'Send to Back', icon: <CmOrderBackIcon size={15} />, onRun: () => actions.onApplyDrawOrder?.('back') },
        { id: 'do-ab', label: 'Bring Above Object', icon: <CmOrderAboveIcon size={15} />, onRun: () => actions.onApplyDrawOrder?.('above') },
        { id: 'do-un', label: 'Send Under Object', icon: <CmOrderUnderIcon size={15} />, onRun: () => actions.onApplyDrawOrder?.('under') },
        { id: 'do-tx', label: 'Bring Text to Front', icon: <CmOrderTextFrontIcon size={15} />, dividerBefore: true, onRun: () => actions.onApplyDrawOrder?.('text_front') },
        { id: 'do-ht', label: 'Send Hatches to Back', icon: <CmOrderHatchBackIcon size={15} />, onRun: () => actions.onApplyDrawOrder?.('hatch_back') },
        { id: 'do-wp', label: 'Send Wipeouts to Back', icon: <CmOrderWipeoutBackIcon size={15} />, onRun: () => actions.onApplyDrawOrder?.('wipeout_back') },
      ];

    case 'tb_styles':
      return [
        { id: 'st-txt', label: 'Text Styles', hint: 'ST', icon: iconFor('STYLE'), command: 'STYLE' },
        { id: 'st-dim', label: 'Dimension Styles', hint: 'D', icon: iconFor('DIMSTYLE'), command: 'DIMSTYLE' },
        { id: 'st-mld', label: 'Multileader Styles', hint: 'MLS', icon: iconFor('MLEADERSTYLE'), command: 'MLEADERSTYLE' },
        { id: 'st-tbl', label: 'Table Styles', icon: iconFor('TABLESTYLE'), command: 'TABLESTYLE' },
        { id: 'st-pt', label: 'Point Styles', hint: 'DDPTYPE', icon: iconFor('DDPTYPE'), command: 'DDPTYPE' },
        { id: 'st-ml', label: 'Multiline Styles', icon: iconFor('MLSTYLE'), command: 'MLSTYLE' },
        { id: 'st-lt', label: 'Linetype Manager', icon: iconFor('LTYPE'), dividerBefore: true, command: 'LTYPE' },
        { id: 'st-lw', label: 'Lineweight Settings', icon: iconFor('LWEIGHT'), command: 'LWEIGHT' },
        { id: 'st-col', label: 'Object Color', icon: iconFor('COLOR'), command: 'COLOR' },
        { id: 'st-sc', label: 'Scale List Edit', icon: iconFor('SCALELISTEDIT'), command: 'SCALELISTEDIT' },
        { id: 'st-plt', label: 'Plot Styles', icon: iconFor('PLOTSTYLE'), command: 'PLOTSTYLE' },
        { id: 'st-std', label: 'CAD Standards', icon: iconFor('STANDARDS'), dividerBefore: true, command: 'STANDARDS' },
        { id: 'st-ltn', label: 'Layer Translator', icon: iconFor('LAYTRANS'), command: 'LAYTRANS' },
      ];

    case 'tb_layout':
      return [
        { id: 'lo-new', label: 'New Layout Sheet', icon: iconFor('NEWLAYOUT'), command: 'NEWLAYOUT' },
        { id: 'lo-ps', label: 'Page Setup Manager', icon: iconFor('PAGESETUP'), command: 'PAGESETUP' },
        { id: 'lo-ms', label: 'Model Space', icon: iconFor('MSPACE'), dividerBefore: true, command: 'MSPACE' },
        { id: 'lo-p', label: 'Paper Space', icon: iconFor('PSPACE'), command: 'PSPACE' },
        { id: 'lo-mv', label: 'Create Viewport (MVIEW)', icon: iconFor('MVIEW'), dividerBefore: true, command: 'MVIEW' },
        { id: 'lo-vp', label: 'Multi-Viewport Layout', icon: iconFor('VPORTS'), onRun: actions.onOpenMultiViewport },
        { id: 'lo-cl', label: 'Clip Viewport', icon: iconFor('VPCLIP'), command: 'VPCLIP' },
        { id: 'lo-lk', label: 'Lock Viewport', icon: iconFor('VPLOCK'), command: 'VPLOCK' },
        { id: 'lo-mx', label: 'Maximize Viewport', icon: iconFor('VPMAX'), command: 'VPMAX' },
        { id: 'lo-mn', label: 'Minimize Viewport', icon: iconFor('VPMIN'), command: 'VPMIN' },
        { id: 'lo-na', label: 'North Arrow', icon: iconFor('NORTHARROW'), dividerBefore: true, command: 'NORTHARROW' },
        { id: 'lo-sb', label: 'Scale Bar', icon: iconFor('SCALEBAR'), command: 'SCALEBAR' },
        { id: 'lo-lg', label: 'Legend', icon: iconFor('LEGEND'), command: 'LEGEND' },
        { id: 'lo-pb', label: 'Batch Publish / Print Book', icon: iconFor('PUBLISH'), dividerBefore: true, command: 'PUBLISH' },
      ];

    case 'tb_constraints':
      return [
        { id: 'cn-par', label: 'Parameters Manager', icon: iconFor('PARAMETERS'), command: 'PARAMETERS' },
        { id: 'cn-aut', label: 'Auto-Constrain', icon: iconFor('GCAUTOCONSTRAIN'), command: 'GCAUTOCONSTRAIN' },
        { id: 'cn-coi', label: 'Coincident', icon: iconFor('GCCOINCIDENT'), dividerBefore: true, command: 'GCCOINCIDENT' },
        { id: 'cn-pll', label: 'Parallel', icon: iconFor('GCPARALLEL'), command: 'GCPARALLEL' },
        { id: 'cn-prp', label: 'Perpendicular', icon: iconFor('GCPERPENDICULAR'), command: 'GCPERPENDICULAR' },
        { id: 'cn-tan', label: 'Tangent', icon: iconFor('GCTANGENT'), command: 'GCTANGENT' },
        { id: 'cn-cnc', label: 'Concentric', icon: iconFor('GCCONCENTRIC'), command: 'GCCONCENTRIC' },
        { id: 'cn-sym', label: 'Symmetric', icon: iconFor('GCSYMMETRIC'), command: 'GCSYMMETRIC' },
        { id: 'cn-eq', label: 'Equal', icon: iconFor('GCEQUAL'), command: 'GCEQUAL' },
        { id: 'cn-fix', label: 'Fix', icon: iconFor('GCFIX'), command: 'GCFIX' },
        { id: 'cn-h', label: 'Horizontal', icon: iconFor('GCHORIZONTAL'), command: 'GCHORIZONTAL' },
        { id: 'cn-v', label: 'Vertical', icon: iconFor('GCVERTICAL'), command: 'GCVERTICAL' },
        { id: 'cn-dl', label: 'Linear Dim Constraint', icon: iconFor('DCLINEAR'), dividerBefore: true, command: 'DCLINEAR' },
        { id: 'cn-da', label: 'Aligned Dim Constraint', icon: iconFor('DCALIGNED'), command: 'DCALIGNED' },
        { id: 'cn-dr', label: 'Radius Dim Constraint', icon: iconFor('DCRADIUS'), command: 'DCRADIUS' },
        { id: 'cn-dg', label: 'Angular Dim Constraint', icon: iconFor('DCANGULAR'), command: 'DCANGULAR' },
        { id: 'cn-del', label: 'Delete Constraints', icon: iconFor('DELCON'), dividerBefore: true, command: 'DELCON' },
      ];

    case 'tb_selection':
      return [
        { id: 'sl-sel', label: 'Select Tool', icon: iconFor('SELECT'), command: 'SELECT' },
        { id: 'sl-all', label: 'Select All', hint: 'Ctrl+A', icon: iconFor('SELECTALL'), command: 'SELECTALL' },
        { id: 'sl-des', label: 'Deselect All', hint: 'Esc', icon: iconFor('DESELECT'), command: 'DESELECT' },
        { id: 'sl-inv', label: 'Invert Selection', icon: iconFor('INVERTSELECT'), command: 'INVERTSELECT' },
        { id: 'sl-prv', label: 'Select Previous', icon: iconFor('SELECTPREV'), command: 'SELECTPREV' },
        { id: 'sl-sim', label: 'Select Similar', hint: 'SS', icon: iconFor('SELECTSIMILAR'), dividerBefore: true, command: 'SELECTSIMILAR' },
        { id: 'sl-fen', label: 'Fence Select', icon: iconFor('FENCE'), command: 'FENCE' },
        { id: 'sl-wp', label: 'Window Polygon', icon: iconFor('WPOLYGON'), command: 'WPOLYGON' },
        { id: 'sl-cp', label: 'Crossing Polygon', icon: iconFor('CPOLYGON'), command: 'CPOLYGON' },
        { id: 'sl-las', label: 'Lasso Select Toggle', icon: iconFor('LASSO'), command: 'LASSO' },
        { id: 'sl-cyc', label: 'Selection Cycling Toggle', icon: iconFor('SCYCLE'), command: 'SCYCLE' },
        { id: 'sl-qs', label: 'Quick Select', hint: 'QSELECT', icon: iconFor('QSELECT'), dividerBefore: true, command: 'QSELECT' },
        { id: 'sl-fl', label: 'Selection Filter', hint: 'FI', icon: iconFor('FILTER'), command: 'FILTER' },
        { id: 'sl-iso', label: 'Isolate Objects', icon: iconFor('ISOLATEOBJECTS'), dividerBefore: true, command: 'ISOLATEOBJECTS' },
        { id: 'sl-hid', label: 'Hide Objects', icon: iconFor('HIDEOBJECTS'), command: 'HIDEOBJECTS' },
        { id: 'sl-uis', label: 'Unisolate Objects', icon: iconFor('UNISOLATEOBJECTS'), command: 'UNISOLATEOBJECTS' },
      ];

    case 'tb_inquiry':
      return [
        { id: 'iq-di', label: 'Measure Distance', hint: 'DI', icon: iconFor('DIST'), command: 'DIST' },
        { id: 'iq-aa', label: 'Measure Area', hint: 'AA', icon: iconFor('AREA'), command: 'AREA' },
        { id: 'iq-ra', label: 'Measure Radius', icon: iconFor('MEASURERADIUS'), command: 'MEASURERADIUS' },
        { id: 'iq-an', label: 'Measure Angle', icon: iconFor('MEASUREANGLE'), command: 'MEASUREANGLE' },
        { id: 'iq-id', label: 'ID Coordinates', hint: 'ID', icon: iconFor('ID'), command: 'ID' },
        { id: 'iq-cal', label: 'Calibrate Scale', icon: iconFor('CALIBRATE'), command: 'CALIBRATE' },
        { id: 'iq-li', label: 'List Object Info', hint: 'LI', icon: iconFor('LIST'), dividerBefore: true, command: 'LIST' },
        { id: 'iq-mp', label: 'Mass Properties', icon: iconFor('MASSPROP'), command: 'MASSPROP' },
        { id: 'iq-tm', label: 'Drawing Time', icon: iconFor('TIME'), command: 'TIME' },
        { id: 'iq-st', label: 'Drawing Status', icon: iconFor('STATUS'), command: 'STATUS' },
        { id: 'iq-qc', label: 'QuickCalc', hint: 'QC', icon: iconFor('QUICKCALC'), command: 'QUICKCALC' },
        { id: 'iq-fi', label: 'Find & Replace Text', hint: 'FIND', icon: iconFor('FIND'), dividerBefore: true, command: 'FIND' },
        { id: 'iq-pu', label: 'Purge Unused', hint: 'PU', icon: iconFor('PURGE'), command: 'PURGE' },
        { id: 'iq-au', label: 'Audit Drawing', icon: iconFor('AUDIT'), command: 'AUDIT' },
        { id: 'iq-un', label: 'Drawing Units', hint: 'UN', icon: iconFor('UNITS'), onRun: actions.onOpenUnits || (() => actions.onExecuteCommand('UNITS')) },
      ];

    case 'tb_solid3d':
      return [
        { id: 's3-box', label: '3D Box', icon: iconFor('BOX'), command: 'BOX' },
        { id: 's3-cyl', label: '3D Cylinder', icon: iconFor('CYLINDER'), command: 'CYLINDER' },
        { id: 's3-con', label: '3D Cone', icon: iconFor('CONE'), command: 'CONE' },
        { id: 's3-sph', label: '3D Sphere', icon: iconFor('SPHERE'), command: 'SPHERE' },
        { id: 's3-pyr', label: '3D Pyramid', icon: iconFor('PYRAMID'), command: 'PYRAMID' },
        { id: 's3-wed', label: '3D Wedge', icon: iconFor('WEDGE'), command: 'WEDGE' },
        { id: 's3-tor', label: '3D Torus', icon: iconFor('TORUS'), command: 'TORUS' },
        { id: 's3-hlx', label: '3D Helix', icon: iconFor('HELIX'), command: 'HELIX' },
        { id: 's3-ext', label: 'Extrude', hint: 'EXT', icon: iconFor('EXTRUDE'), dividerBefore: true, command: 'EXTRUDE' },
        { id: 's3-pp', label: 'Presspull', icon: iconFor('PRESSPULL'), command: 'PRESSPULL' },
        { id: 's3-rev', label: 'Revolve', hint: 'REV', icon: iconFor('REVOLVE'), command: 'REVOLVE' },
        { id: 's3-swp', label: 'Sweep', icon: iconFor('SWEEP'), command: 'SWEEP' },
        { id: 's3-lft', label: 'Loft', icon: iconFor('LOFT'), command: 'LOFT' },
        { id: 's3-uni', label: 'Boolean Union', hint: 'UNI', icon: iconFor('UNION'), dividerBefore: true, command: 'UNION' },
        { id: 's3-sub', label: 'Boolean Subtract', hint: 'SU', icon: iconFor('SUBTRACT'), command: 'SUBTRACT' },
        { id: 's3-int', label: 'Boolean Intersect', hint: 'IN', icon: iconFor('INTERSECT'), command: 'INTERSECT' },
        { id: 's3-shl', label: 'Shell Solid', icon: iconFor('SHELL'), command: 'SHELL' },
        { id: 's3-sec', label: 'Section Plane', icon: iconFor('SECTIONPLANE'), command: 'SECTIONPLANE' },
        { id: 's3-mv', label: '3D Move', icon: iconFor('3DMOVE'), dividerBefore: true, command: '3DMOVE' },
        { id: 's3-rot', label: '3D Rotate', icon: iconFor('3DROTATE'), command: '3DROTATE' },
        { id: 's3-sc', label: '3D Scale', icon: iconFor('3DSCALE'), command: '3DSCALE' },
        { id: 's3-ar', label: '3D Array', icon: iconFor('3DARRAY'), command: '3DARRAY' },
        { id: 's3-mi', label: '3D Mirror', icon: iconFor('3DMIRROR'), command: '3DMIRROR' },
        { id: 's3-stl', label: 'Export STL', icon: iconFor('STLOUT'), dividerBefore: true, command: 'STLOUT' },
        { id: 's3-obj', label: 'Export OBJ', icon: iconFor('OBJOUT'), command: 'OBJOUT' },
      ];

    case 'tb_engineering':
      return [
        { id: 'en-cogo', label: 'Import 3D COGO Points', icon: iconFor('COGOIMPORT'), command: 'COGOIMPORT' },
        { id: 'en-aln', label: 'Horizontal Alignment', hint: 'ALN', icon: <CmCorridorIcon size={15} />, command: 'CIVILALIGNMENT' },
        { id: 'en-prof', label: 'Vertical Profile', hint: 'PROF', icon: <CmPolylineIcon size={15} />, command: 'CIVILPROFILE' },
        { id: 'en-tin', label: 'Build TIN Surface', icon: <CmAreaIcon size={15} />, command: 'TIN_SURFACE' },
        { id: 'en-cor', label: '3D Corridor Model', icon: iconFor('CORRIDOR_3D'), command: 'CORRIDOR_3D' },
        { id: 'en-split', label: 'Plan & Profile Split', icon: <CmSheetIcon size={15} />, onRun: actions.onOpenPlanProfileSplit },
        { id: 'en-surf', label: 'Surfaces & Volumes', icon: <CmCorridorIcon size={15} />, onRun: () => actions.onOpenCivilStudio('surfaces') },
        { id: 'en-cant', label: 'Rail Cant Editor', icon: <CmRailIcon size={15} />, dividerBefore: true, onRun: () => actions.onOpenRailTool('cant_editor') },
        { id: 'en-turn', label: 'Turnout Catalog', icon: <CmRailIcon size={15} />, onRun: () => actions.onOpenRailTool('turnout_catalog') },
        { id: 'en-spir', label: 'Clothoid Spiral', icon: <CmSplineIcon size={15} />, onRun: () => actions.onOpenPlatformHub('spiral') },
        { id: 'en-3d', label: '3D Sample Site', icon: <CmModel3DIcon size={15} />, dividerBefore: true, command: 'SAMPLE_WORLD3D' },
        { id: 'en-crs', label: 'CRS / GIS & GeoJSON', icon: <CmPlatformIcon size={15} />, onRun: () => actions.onOpenPlatformHub('crs') },
      ];
  }
}

export const StudioToolbarButtons: React.FC<{
  toolbarId: StudioToolbarItemId;
  orientation: 'horizontal' | 'vertical' | 'grid';
  actions: StudioToolbarActions;
}> = ({ toolbarId, orientation, actions }) => {
  const isDynamic = toolbarId === 'tb_dynamic';
  const dynamicCtx = isDynamic
    ? resolveDynamicToolbarContext(actions.activeCommand, actions.selectedEntities)
    : null;

  const tools: ToolbarToolDef[] = isDynamic && dynamicCtx
    ? dynamicCtx.commands.map((spec) => ({
        id: `dyn-${dynamicCtx.contextId}-${spec.command}`,
        label: spec.label,
        hint: spec.hint,
        icon: iconFor(spec.command),
        command: spec.command,
        dividerBefore: spec.dividerBefore,
      }))
    : buildStaticTools(toolbarId as Exclude<StudioToolbarItemId, 'tb_dynamic'>, actions);

  const containerClass =
    orientation === 'vertical'
      ? 'flex flex-col items-center gap-0.5'
      : orientation === 'grid'
        ? 'flex flex-wrap items-center gap-0.5 p-1.5 max-w-[320px]'
        : 'flex items-center gap-0.5 max-w-full overflow-x-auto no-scrollbar';

  const draftingToggles: Array<{
    key: 'ortho' | 'polar' | 'osnap' | 'grid';
    label: string;
    active: boolean;
    icon: React.ReactNode;
  }> =
    dynamicCtx?.showDraftingToggles && actions.onToggleSetting
      ? [
          { key: 'ortho', label: 'Ortho (F8)', active: Boolean(actions.orthoOn), icon: <CmOrthoIcon size={13} /> },
          { key: 'polar', label: 'Polar (F10)', active: Boolean(actions.polarOn), icon: <CmPolarIcon size={13} /> },
          { key: 'osnap', label: 'OSNAP (F3)', active: Boolean(actions.osnapOn), icon: <CmSnapIcon size={13} /> },
          { key: 'grid', label: 'Grid (F7)', active: Boolean(actions.gridOn), icon: <CmGridIcon size={13} /> },
        ]
      : [];

  return (
    <div
      className={containerClass}
      data-toolbar-id={toolbarId}
      data-dynamic-toolbar-context={dynamicCtx?.contextId}
    >
      {isDynamic && dynamicCtx && orientation !== 'vertical' && (
        <div
          title={dynamicCtx.subtitle}
          className="inline-flex items-center gap-1 h-6 px-2 mr-0.5 rounded bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] border border-[color-mix(in_srgb,var(--cm-cyan)_30%,transparent)] text-[10px] font-semibold tracking-wide whitespace-nowrap shrink-0 select-none"
        >
          <CmSparkIcon size={11} />
          <span>{dynamicCtx.badgeLabel}</span>
        </div>
      )}

      {isDynamic && dynamicCtx && orientation === 'vertical' && (
        <div
          title={dynamicCtx.subtitle}
          className="w-7 h-6 mb-0.5 rounded bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] flex items-center justify-center shrink-0"
        >
          <CmSparkIcon size={12} />
        </div>
      )}

      {tools.map((tool) => {
        const active = Boolean(tool.active || (tool.command && tool.command === actions.activeCommand));
        return (
          <React.Fragment key={tool.id}>
            {tool.dividerBefore && orientation !== 'grid' && (
              <span
                aria-hidden="true"
                className={
                  orientation === 'vertical'
                    ? 'w-5 h-px bg-[var(--cm-border)] my-0.5 shrink-0'
                    : 'h-4 w-px bg-[var(--cm-border)] mx-0.5 shrink-0'
                }
              />
            )}
            <button
              type="button"
              disabled={tool.disabled}
              title={tool.hint ? `${tool.label} (${tool.hint})` : tool.label}
              aria-label={tool.label}
              aria-pressed={tool.active !== undefined ? tool.active : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (tool.disabled) return;
                if (tool.onRun) tool.onRun();
                else if (tool.command) actions.onExecuteCommand(tool.command);
              }}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors shrink-0 disabled:opacity-35 ${
                active
                  ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)]'
                  : 'text-[var(--cm-text-muted)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              {tool.icon}
            </button>
          </React.Fragment>
        );
      })}

      {draftingToggles.length > 0 && actions.onToggleSetting && (
        <>
          <span
            aria-hidden="true"
            className={
              orientation === 'vertical'
                ? 'w-5 h-px bg-[var(--cm-border)] my-0.5 shrink-0'
                : 'h-4 w-px bg-[var(--cm-border)] mx-0.5 shrink-0'
            }
          />
          {draftingToggles.map((tg) => (
            <button
              key={tg.key}
              type="button"
              title={`Toggle ${tg.label}`}
              aria-label={`Toggle ${tg.label}`}
              aria-pressed={tg.active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => actions.onToggleSetting?.(tg.key)}
              className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                tg.active
                  ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-cyan)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--cm-cyan)_35%,transparent)]'
                  : 'text-[var(--cm-text-subtle)] hover:text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
              }`}
            >
              {tg.icon}
            </button>
          ))}
        </>
      )}
    </div>
  );
};
