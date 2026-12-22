import React from 'react';
import { CmdFileIcon, DwgFileIcon, DxfFileIcon } from './StudioFileIcons';
import {
  CmAnnotateIcon,
  CmArcIcon,
  CmAreaIcon,
  CmArrayIcon,
  CmChamferIcon,
  CmCircleIcon,
  CmCopyIcon,
  CmCorridorIcon,
  CmDiffIcon,
  CmEllipseIcon,
  CmExplodeIcon,
  CmExtendIcon,
  CmFilletIcon,
  CmFitViewIcon,
  CmHatchIcon,
  CmJoinIcon,
  CmLeaderIcon,
  CmLineIcon,
  CmMeasureIcon,
  CmMirrorIcon,
  CmModel3DIcon,
  CmMoveIcon,
  CmNewFileIcon,
  CmOffsetIcon,
  CmOpenFileIcon,
  CmPlatformIcon,
  CmPlotIcon,
  CmPointIcon,
  CmPolygonIcon,
  CmPolylineIcon,
  CmRailIcon,
  CmRectIcon,
  CmRedoIcon,
  CmRotateIcon,
  CmScaleIcon,
  CmSelectIcon,
  CmSheetIcon,
  CmSplineIcon,
  CmTableIcon,
  CmTextIcon,
  CmTrashIcon,
  CmTrimIcon,
  CmUndoIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { StudioDockItemId } from '../../engine/studioDocking';
import type { RailToolModalId } from '../RailToolsModal';
import type { PlatformHubTab } from './StudioPlatformHub';

export type StudioToolbarItemId =
  | 'tb_standard'
  | 'tb_draw'
  | 'tb_modify'
  | 'tb_annotate'
  | 'tb_engineering';

interface ToolbarToolDef {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  command?: CadCommandId;
  disabled?: boolean;
  dividerBefore?: boolean;
  onRun?: () => void;
}

export interface StudioToolbarActions {
  activeCommand: CadCommandId | null;
  canUndo: boolean;
  canRedo: boolean;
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
}

export function isStudioToolbarId(id: StudioDockItemId): id is StudioToolbarItemId {
  return (
    id === 'tb_standard' ||
    id === 'tb_draw' ||
    id === 'tb_modify' ||
    id === 'tb_annotate' ||
    id === 'tb_engineering'
  );
}

export const StudioToolbarButtons: React.FC<{
  toolbarId: StudioToolbarItemId;
  orientation: 'horizontal' | 'vertical' | 'grid';
  actions: StudioToolbarActions;
}> = ({ toolbarId, orientation, actions }) => {
  let tools: ToolbarToolDef[] = [];

  if (toolbarId === 'tb_standard') {
    tools = [
      { id: 'std-new', label: 'New Drawing (.dwg)', hint: 'Ctrl+N', icon: <CmNewFileIcon size={15} />, onRun: actions.onNewFile },
      { id: 'std-open', label: 'Open / Import (.dwg, .cmd, .dxf)', hint: 'Ctrl+O', icon: <CmOpenFileIcon size={15} />, onRun: actions.onOpenFile },
      { id: 'std-dwg', label: 'Save (.dwg Default)', hint: 'Ctrl+S', icon: <DwgFileIcon size={16} />, onRun: actions.onSaveFile },
      { id: 'std-cmd', label: 'Save CAD MASTER (.cmd)', icon: <CmdFileIcon size={16} />, onRun: actions.onSaveCmdFile },
      { id: 'std-dxf', label: 'Export DXF', icon: <DxfFileIcon size={16} />, onRun: actions.onExportDxf },
      { id: 'std-undo', label: 'Undo', hint: 'Ctrl+Z', icon: <CmUndoIcon size={15} />, disabled: !actions.canUndo, dividerBefore: true, onRun: actions.onUndo },
      { id: 'std-redo', label: 'Redo', hint: 'Ctrl+Y', icon: <CmRedoIcon size={15} />, disabled: !actions.canRedo, onRun: actions.onRedo },
      { id: 'std-sel', label: 'Select / Vertex Edit', hint: 'Esc', icon: <CmSelectIcon size={15} />, dividerBefore: true, onRun: actions.onClearSelection },
      { id: 'std-dist', label: 'Measure Distance', hint: 'DI', icon: <CmMeasureIcon size={15} />, command: 'DIST' },
      { id: 'std-area', label: 'Measure Area', hint: 'AA', icon: <CmAreaIcon size={15} />, command: 'AREA' },
      { id: 'std-fit', label: 'Zoom Extents', hint: 'ZE', icon: <CmFitViewIcon size={15} />, command: 'ZOOM_EXTENTS' },
      { id: 'std-plot', label: 'Plot / PDF', hint: 'Ctrl+P', icon: <CmPlotIcon size={15} />, dividerBefore: true, onRun: actions.onOpenPlot },
      { id: 'std-diff', label: 'Drawing Diff', icon: <CmDiffIcon size={15} />, onRun: () => actions.onOpenPlatformHub('diff') },
      { id: 'std-hub', label: 'Platform Hub (Perf / GIS / Macros)', icon: <CmPlatformIcon size={15} />, onRun: () => actions.onOpenPlatformHub('performance') },
    ];
  } else if (toolbarId === 'tb_draw') {
    tools = [
      { id: 'dr-line', label: 'Line', hint: 'L', icon: <CmLineIcon size={15} />, command: 'LINE' },
      { id: 'dr-pl', label: 'Polyline', hint: 'PL', icon: <CmPolylineIcon size={15} />, command: 'PLINE' },
      { id: 'dr-rect', label: 'Rectangle', hint: 'REC', icon: <CmRectIcon size={15} />, command: 'RECTANG' },
      { id: 'dr-cir', label: 'Circle', hint: 'C', icon: <CmCircleIcon size={15} />, command: 'CIRCLE' },
      { id: 'dr-arc', label: 'Arc', hint: 'A', icon: <CmArcIcon size={15} />, command: 'ARC' },
      { id: 'dr-pol', label: 'Polygon', hint: 'POL', icon: <CmPolygonIcon size={15} />, command: 'POLYGON' },
      { id: 'dr-ell', label: 'Ellipse', hint: 'EL', icon: <CmEllipseIcon size={15} />, command: 'ELLIPSE' },
      { id: 'dr-spl', label: 'Spline', hint: 'SPL', icon: <CmSplineIcon size={15} />, command: 'SPLINE' },
      { id: 'dr-pt', label: 'Point', hint: 'PO', icon: <CmPointIcon size={15} />, dividerBefore: true, command: 'POINT' },
      { id: 'dr-hatch', label: 'Hatch Fill', hint: 'H', icon: <CmHatchIcon size={15} />, command: 'HATCH' },
    ];
  } else if (toolbarId === 'tb_modify') {
    tools = [
      { id: 'md-mv', label: 'Move', hint: 'M', icon: <CmMoveIcon size={15} />, command: 'MOVE' },
      { id: 'md-co', label: 'Copy', hint: 'CO', icon: <CmCopyIcon size={15} />, command: 'COPY' },
      { id: 'md-ro', label: 'Rotate', hint: 'RO', icon: <CmRotateIcon size={15} />, command: 'ROTATE' },
      { id: 'md-sc', label: 'Scale', hint: 'SC', icon: <CmScaleIcon size={15} />, command: 'SCALE' },
      { id: 'md-mi', label: 'Mirror', hint: 'MI', icon: <CmMirrorIcon size={15} />, command: 'MIRROR' },
      { id: 'md-off', label: 'Offset', hint: 'O', icon: <CmOffsetIcon size={15} />, command: 'OFFSET' },
      { id: 'md-ar', label: 'Array', hint: 'AR', icon: <CmArrayIcon size={15} />, command: 'ARRAY' },
      { id: 'md-tr', label: 'Trim', hint: 'TR', icon: <CmTrimIcon size={15} />, dividerBefore: true, command: 'TRIM' },
      { id: 'md-ex', label: 'Extend', hint: 'EX', icon: <CmExtendIcon size={15} />, command: 'EXTEND' },
      { id: 'md-fil', label: 'Fillet', hint: 'F', icon: <CmFilletIcon size={15} />, command: 'FILLET' },
      { id: 'md-cha', label: 'Chamfer', hint: 'CHA', icon: <CmChamferIcon size={15} />, command: 'CHAMFER' },
      { id: 'md-j', label: 'Join', hint: 'J', icon: <CmJoinIcon size={15} />, command: 'JOIN' },
      { id: 'md-xp', label: 'Explode', hint: 'X', icon: <CmExplodeIcon size={15} />, command: 'EXPLODE' },
      { id: 'md-er', label: 'Erase', hint: 'E', icon: <CmTrashIcon size={15} />, dividerBefore: true, command: 'ERASE' },
    ];
  } else if (toolbarId === 'tb_annotate') {
    tools = [
      { id: 'an-mt', label: 'Multiline Text', hint: 'MT', icon: <CmTextIcon size={15} />, command: 'MTEXT' },
      { id: 'an-dli', label: 'Linear Dimension', hint: 'DLI', icon: <CmAnnotateIcon size={15} />, command: 'DIMLINEAR' },
      { id: 'an-dal', label: 'Aligned Dimension', hint: 'DAL', icon: <CmMeasureIcon size={15} />, command: 'DIMALIGNED' },
      { id: 'an-dra', label: 'Radius Dimension', hint: 'DRA', icon: <CmCircleIcon size={15} />, command: 'DIMRADIUS' },
      { id: 'an-dan', label: 'Angular Dimension', hint: 'DAN', icon: <CmArcIcon size={15} />, command: 'DIMANGULAR' },
      { id: 'an-mld', label: 'Multileader', hint: 'MLD', icon: <CmLeaderIcon size={15} />, dividerBefore: true, command: 'MLEADER' },
      { id: 'an-tbl', label: 'Insert Table', hint: 'TB', icon: <CmTableIcon size={15} />, command: 'TABLE' },
      { id: 'an-h', label: 'Hatch Fill', hint: 'H', icon: <CmHatchIcon size={15} />, command: 'HATCH' },
    ];
  } else {
    tools = [
      { id: 'en-aln', label: 'Horizontal Alignment', hint: 'ALN', icon: <CmCorridorIcon size={15} />, command: 'CIVILALIGNMENT' },
      { id: 'en-prof', label: 'Vertical Profile', hint: 'PROF', icon: <CmPolylineIcon size={15} />, command: 'CIVILPROFILE' },
      { id: 'en-tin', label: 'Build TIN Surface', icon: <CmAreaIcon size={15} />, command: 'TIN_SURFACE' },
      { id: 'en-split', label: 'Plan & Profile Split', icon: <CmSheetIcon size={15} />, onRun: actions.onOpenPlanProfileSplit },
      { id: 'en-surf', label: 'Surfaces & Volumes', icon: <CmCorridorIcon size={15} />, onRun: () => actions.onOpenCivilStudio('surfaces') },
      { id: 'en-cant', label: 'Rail Cant Editor', icon: <CmRailIcon size={15} />, dividerBefore: true, onRun: () => actions.onOpenRailTool('cant_editor') },
      { id: 'en-turn', label: 'Turnout Catalog', icon: <CmRailIcon size={15} />, onRun: () => actions.onOpenRailTool('turnout_catalog') },
      { id: 'en-spir', label: 'Clothoid Spiral', icon: <CmSplineIcon size={15} />, onRun: () => actions.onOpenPlatformHub('spiral') },
      { id: 'en-3d', label: '3D Sample Site', icon: <CmModel3DIcon size={15} />, dividerBefore: true, command: 'SAMPLE_WORLD3D' },
      { id: 'en-crs', label: 'CRS / GIS & GeoJSON', icon: <CmPlatformIcon size={15} />, onRun: () => actions.onOpenPlatformHub('crs') },
      { id: 'en-vp', label: 'Multi-Viewport Layout', icon: <CmSheetIcon size={15} />, onRun: actions.onOpenMultiViewport },
    ];
  }

  const containerClass =
    orientation === 'vertical'
      ? 'flex flex-col items-center gap-0.5'
      : orientation === 'grid'
        ? 'flex flex-wrap items-center gap-0.5 p-1.5 max-w-[300px]'
        : 'flex items-center gap-0.5';

  return (
    <div className={containerClass}>
      {tools.map((tool) => {
        const active = Boolean(tool.command && tool.command === actions.activeCommand);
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
    </div>
  );
};
