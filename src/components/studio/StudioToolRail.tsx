import React, { useEffect, useRef, useState } from 'react';
import {
  CmAnnotateIcon,
  CmCorridorIcon,
  CmDrawIcon,
  CmLibraryIcon,
  CmModel3DIcon,
  CmRailIcon,
  CmRefineIcon,
  CmSelectIcon,
  CmSheetIcon,
  CmTransformIcon,
} from './StudioIcons';
import type { CadCommandId } from '../../engine/commands';
import type { StudioWorkspaceId } from './StudioHeader';
import type { RailToolModalId } from '../RailToolsModal';

interface ToolAction {
  id: string;
  label: string;
  hint?: string;
  command?: CadCommandId;
  onRun?: () => void;
}

interface ToolGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  primaryCommand?: CadCommandId;
  actions: ToolAction[];
}

interface StudioToolRailProps {
  activeWorkspace: StudioWorkspaceId;
  activeCommand: CadCommandId | null;
  onExecuteCommand: (cmd: CadCommandId) => void;
  onOpenCivilStudio: (tab: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama') => void;
  onOpenPlanProfileSplit: () => void;
  onOpenRailTool: (tab: RailToolModalId) => void;
  onOpenPlot: () => void;
  onOpenMultiViewport: () => void;
  onToggleLayersPanel: () => void;
  onOpenBlocksPanel: () => void;
  onClearSelection: () => void;
}

export const StudioToolRail: React.FC<StudioToolRailProps> = ({
  activeWorkspace,
  activeCommand,
  onExecuteCommand,
  onOpenCivilStudio,
  onOpenPlanProfileSplit,
  onOpenRailTool,
  onOpenPlot,
  onOpenMultiViewport,
  onToggleLayersPanel,
  onOpenBlocksPanel,
  onClearSelection,
}) => {
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (openGroupId && railRef.current && !railRef.current.contains(e.target as Node)) {
        setOpenGroupId(null);
      }
    };
    window.addEventListener('mousedown', onDocDown);
    return () => window.removeEventListener('mousedown', onDocDown);
  }, [openGroupId]);

  const baseGroups: ToolGroup[] = [
    {
      id: 'select',
      label: 'Select & Measure',
      icon: <CmSelectIcon size={19} />,
      actions: [
        { id: 'ptr', label: 'Pointer / Vertex Edit', hint: 'Esc', onRun: onClearSelection },
        { id: 'qsel', label: 'Quick Select', command: 'QSELECT' },
        { id: 'flt', label: 'Selection Filter', command: 'FILTER' },
        { id: 'sim', label: 'Select Similar', command: 'SELECTSIMILAR' },
        { id: 'dist', label: 'Measure Distance', hint: 'DI', command: 'DIST' },
        { id: 'area', label: 'Measure Area', hint: 'AA', command: 'AREA' },
        { id: 'idpt', label: 'Identify Point', hint: 'ID', command: 'ID' },
      ],
    },
    {
      id: 'draw',
      label: 'Draw Geometry',
      icon: <CmDrawIcon size={19} />,
      primaryCommand: 'LINE',
      actions: [
        { id: 'line', label: 'Line', hint: 'L', command: 'LINE' },
        { id: 'pline', label: 'Polyline', hint: 'PL', command: 'PLINE' },
        { id: 'rect', label: 'Rectangle', hint: 'REC', command: 'RECTANG' },
        { id: 'circle', label: 'Circle', hint: 'C', command: 'CIRCLE' },
        { id: 'arc', label: 'Arc', hint: 'A', command: 'ARC' },
        { id: 'poly', label: 'Polygon', hint: 'POL', command: 'POLYGON' },
        { id: 'ellipse', label: 'Ellipse', hint: 'EL', command: 'ELLIPSE' },
        { id: 'spline', label: 'Spline Curve', hint: 'SPL', command: 'SPLINE' },
        { id: 'pt', label: 'Point', hint: 'PO', command: 'POINT' },
        { id: 'ray', label: 'Ray', command: 'RAY' },
        { id: 'xline', label: 'Construction Line', hint: 'XL', command: 'XLINE' },
      ],
    },
    {
      id: 'transform',
      label: 'Transform',
      icon: <CmTransformIcon size={19} />,
      actions: [
        { id: 'move', label: 'Move', hint: 'M', command: 'MOVE' },
        { id: 'copy', label: 'Copy', hint: 'CO', command: 'COPY' },
        { id: 'rotate', label: 'Rotate', hint: 'RO', command: 'ROTATE' },
        { id: 'scale', label: 'Scale', hint: 'SC', command: 'SCALE' },
        { id: 'mirror', label: 'Mirror', hint: 'MI', command: 'MIRROR' },
        { id: 'stretch', label: 'Stretch', hint: 'S', command: 'STRETCH' },
        { id: 'offset', label: 'Offset', hint: 'O', command: 'OFFSET' },
        { id: 'array', label: 'Rectangular Array', hint: 'AR', command: 'ARRAY' },
        { id: 'arrayp', label: 'Polar Array', command: 'ARRAYPOLAR' },
        { id: 'arraypath', label: 'Path Array', command: 'ARRAYPATH' },
      ],
    },
    {
      id: 'modify',
      label: 'Refine & Edit',
      icon: <CmRefineIcon size={19} />,
      actions: [
        { id: 'trim', label: 'Trim', hint: 'TR', command: 'TRIM' },
        { id: 'extend', label: 'Extend', hint: 'EX', command: 'EXTEND' },
        { id: 'fillet', label: 'Fillet', hint: 'F', command: 'FILLET' },
        { id: 'chamfer', label: 'Chamfer', hint: 'CHA', command: 'CHAMFER' },
        { id: 'break', label: 'Break', hint: 'BR', command: 'BREAK' },
        { id: 'join', label: 'Join', hint: 'J', command: 'JOIN' },
        { id: 'explode', label: 'Explode', hint: 'X', command: 'EXPLODE' },
        { id: 'pedit', label: 'Edit Polyline', hint: 'PE', command: 'PEDIT' },
        { id: 'reverse', label: 'Reverse Direction', command: 'REVERSE' },
        { id: 'flatten', label: 'Flatten Z', command: 'FLATTEN' },
        { id: 'overkill', label: 'Clean Duplicates', command: 'OVERKILL' },
        { id: 'erase', label: 'Erase', hint: 'E', command: 'ERASE' },
      ],
    },
    {
      id: 'annotate',
      label: 'Annotate',
      icon: <CmAnnotateIcon size={19} />,
      actions: [
        { id: 'mtext', label: 'Multiline Text', hint: 'MT', command: 'MTEXT' },
        { id: 'text', label: 'Single Line Text', hint: 'DT', command: 'TEXT' },
        { id: 'dimlin', label: 'Linear Dimension', hint: 'DLI', command: 'DIMLINEAR' },
        { id: 'dimalign', label: 'Aligned Dimension', hint: 'DAL', command: 'DIMALIGNED' },
        { id: 'dimrad', label: 'Radius Dimension', hint: 'DRA', command: 'DIMRADIUS' },
        { id: 'dimang', label: 'Angular Dimension', hint: 'DAN', command: 'DIMANGULAR' },
        { id: 'dimcont', label: 'Continue Dimension', command: 'DIMCONTINUE' },
        { id: 'mleader', label: 'Multileader', hint: 'MLD', command: 'MLEADER' },
        { id: 'table', label: 'Insert Table', hint: 'TB', command: 'TABLE' },
        { id: 'hatch', label: 'Hatch Fill', hint: 'H', command: 'HATCH' },
        { id: 'revcloud', label: 'Revision Cloud', command: 'REVCLOUD' },
        { id: 'wipeout', label: 'Wipeout Mask', command: 'WIPEOUT' },
      ],
    },
    {
      id: 'blocks',
      label: 'Library & Assets',
      icon: <CmLibraryIcon size={19} />,
      actions: [
        { id: 'blk-panel', label: 'Open Block Library', onRun: onOpenBlocksPanel },
        { id: 'insert', label: 'Insert Block', hint: 'I', command: 'INSERT' },
        { id: 'block', label: 'Create Block', hint: 'B', command: 'BLOCK' },
        { id: 'burst', label: 'Explode Attributes', command: 'BURST' },
        { id: 'lay-panel', label: 'Open Layers Inspector', onRun: onToggleLayersPanel },
      ],
    },
  ];

  const workspaceGroups: ToolGroup[] = [];

  if (activeWorkspace === 'modeling') {
    workspaceGroups.push({
      id: '3d-tools',
      label: '3D Modeling',
      icon: <CmModel3DIcon size={19} />,
      actions: [
        { id: 'box', label: 'Box Solid', command: 'BOX' },
        { id: 'cyl', label: 'Cylinder Solid', command: 'CYLINDER' },
        { id: 'sph', label: 'Sphere Solid', command: 'SPHERE' },
        { id: 'ext', label: 'Extrude Profile', command: 'EXTRUDE' },
        { id: 'rev', label: 'Revolve Profile', command: 'REVOLVE' },
        { id: 'sec', label: '3D Section Plane', command: 'SECTIONPLANE' },
        { id: 'site', label: 'Generate Sample 3D Site', command: 'SAMPLE_WORLD3D' },
        { id: 'corr3d', label: 'Toggle 3D Corridor Mesh', command: 'CORRIDOR_3D' },
      ],
    });
  }

  if (activeWorkspace === 'corridor') {
    workspaceGroups.push({
      id: 'civil-tools',
      label: 'Corridor & Civil',
      icon: <CmCorridorIcon size={19} />,
      actions: [
        { id: 'cogo', label: 'Import Survey Points (CSV)', command: 'COGOIMPORT' },
        { id: 'tin', label: 'Build / Rebuild TIN Surface', command: 'TIN_SURFACE' },
        { id: 'aln', label: 'Create Alignment', command: 'CIVILALIGNMENT' },
        { id: 'prof', label: 'Create Vertical Profile', command: 'CIVILPROFILE' },
        { id: 'split', label: 'Plan & Profile Split View', onRun: onOpenPlanProfileSplit },
        { id: 'corr', label: 'Corridor 3D View', command: 'CORRIDOR_3D' },
        { id: 'studio-surf', label: 'Surfaces & Volumes', onRun: () => onOpenCivilStudio('surfaces') },
        { id: 'studio-pipe', label: 'Pipe Networks', onRun: () => onOpenCivilStudio('pipes') },
        { id: 'studio-asm', label: 'Corridor Assemblies', onRun: () => onOpenCivilStudio('assemblies') },
        { id: 'studio-data', label: 'DXF & LandXML Exchange', onRun: () => onOpenCivilStudio('data') },
      ],
    });
  }

  if (activeWorkspace === 'rail') {
    workspaceGroups.push({
      id: 'rail-tools',
      label: 'Railway Engineering',
      icon: <CmRailIcon size={19} />,
      actions: [
        { id: 'r-aln', label: 'Track Alignment Tools', command: 'CIVILALIGNMENT' },
        { id: 'r-reg', label: 'Horizontal Regression', onRun: () => onOpenRailTool('regression') },
        { id: 'r-lines', label: 'Left / Right Rail Lines', onRun: () => onOpenRailTool('rail_lines') },
        { id: 'r-plat', label: 'Platform Edge Offsets', onRun: () => onOpenRailTool('platform_edge') },
        { id: 'r-cant', label: 'Cant Editor & Diagram', onRun: () => onOpenRailTool('cant_editor') },
        { id: 'r-turn', label: 'Turnout & Crossover Catalog', onRun: () => onOpenRailTool('turnout_catalog') },
        { id: 'r-div', label: 'Diverted Profile', command: 'CIVILPROFILE' },
        { id: 'r-sub', label: 'Railway Subassemblies', onRun: () => onOpenCivilStudio('assemblies') },
      ],
    });
  }

  if (activeWorkspace === 'sheets') {
    workspaceGroups.push({
      id: 'sheet-tools',
      label: 'Sheets & Plot',
      icon: <CmSheetIcon size={19} />,
      actions: [
        { id: 'vp', label: 'Multi-Viewport Layout', onRun: onOpenMultiViewport },
        { id: 'plot', label: 'Plot / Export PDF', onRun: onOpenPlot },
        { id: 'tbl', label: 'Title Block Table', command: 'TABLE' },
        { id: 'mt', label: 'Sheet Notes (MText)', command: 'MTEXT' },
      ],
    });
  }

  const allGroups = [...baseGroups, ...workspaceGroups];

  return (
    <aside
      ref={railRef}
      aria-label="Design Tool Dock"
      className="fixed left-3 top-[60px] z-30 flex flex-col gap-1 p-1.5 rounded-2xl cm-surface"
    >
      {allGroups.map((group) => {
        const isOpen = openGroupId === group.id;
        const hasActiveCmd = group.actions.some((a) => a.command && a.command === activeCommand);
        const isSpecial = ['3d-tools', 'civil-tools', 'rail-tools', 'sheet-tools'].includes(group.id);
        return (
          <div key={group.id} className="relative">
            {isSpecial && <div className="h-px bg-[var(--cm-border)] my-1 mx-1" />}
            <button
              type="button"
              title={group.label}
              aria-label={group.label}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenGroupId((prev) => (prev === group.id ? null : group.id))}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                isOpen || hasActiveCmd
                  ? 'bg-[var(--cm-accent)] text-[var(--cm-accent-fg)]'
                  : isSpecial
                    ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] hover:bg-[var(--cm-accent)] hover:text-[var(--cm-accent-fg)]'
                    : 'text-[var(--cm-text-muted)] hover:bg-[var(--cm-surface-hover)] hover:text-[var(--cm-text)]'
              }`}
            >
              {group.icon}
            </button>

            {isOpen && (
              <div className="cad-anim-menu absolute left-full top-0 ml-2.5 w-60 rounded-2xl cm-surface-solid p-2 z-50">
                <div className="px-2.5 py-1 text-[11px] font-semibold text-[var(--cm-text-subtle)]">
                  {group.label}
                </div>
                <div className="max-h-[65vh] overflow-y-auto cad-scroll space-y-0.5 mt-0.5">
                  {group.actions.map((act) => {
                    const active = Boolean(act.command && act.command === activeCommand);
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setOpenGroupId(null);
                          if (act.onRun) act.onRun();
                          else if (act.command) onExecuteCommand(act.command);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] transition-colors ${
                          active
                            ? 'bg-[var(--cm-accent-soft)] text-[var(--cm-accent)] font-semibold'
                            : 'text-[var(--cm-text)] hover:bg-[var(--cm-surface-hover)]'
                        }`}
                      >
                        <span className="truncate">{act.label}</span>
                        {act.hint && (
                          <span className="font-mono-cad text-[10px] text-[var(--cm-text-subtle)] shrink-0">
                            {act.hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </aside>
  );
};
