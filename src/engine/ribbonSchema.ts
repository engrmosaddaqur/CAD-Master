import type { CadCommandId } from './commands';

export interface RibbonSchemaPanel {
  id: string;
  label: string;
  commands: string[];
  collapsibleOnMobile?: boolean;
}

export interface RibbonSchemaTab {
  id: string;
  label: string;
  panels: RibbonSchemaPanel[];
}

export interface RibbonSchemaWorkspace {
  tabs: RibbonSchemaTab[];
}

export interface RibbonSchemaDocument {
  schemaVersion: '1.0';
  workspaces: Record<string, RibbonSchemaWorkspace>;
}

/**
 * Single source of truth connecting Desktop Horizontal Ribbon and Android/Tablet Compact Strip.
 * Every commandId maps either to a native CadCommandId or a Civil 3D Studio tab route.
 */
export const RIBBON_SCHEMA_V1: RibbonSchemaDocument = {
  schemaVersion: '1.0',
  workspaces: {
    drafting_annotation: {
      tabs: [
        {
          id: 'tab_home',
          label: 'Home',
          panels: [
            {
              id: 'pnl_draw',
              label: 'Draw',
              commands: ['LINE_CREATE', 'PLINE_CREATE', 'ARC_CREATE', 'CIRCLE_CREATE', 'SPLINE_CREATE', 'HATCH_CREATE', 'MTEXT_CREATE'],
            },
            {
              id: 'pnl_modify',
              label: 'Modify',
              commands: ['MOVE_OBJ', 'COPY_OBJ', 'ROTATE_OBJ', 'SCALE_OBJ', 'TRIM_OBJ', 'EXTEND_OBJ', 'OFFSET_OBJ', 'FILLET_OBJ', 'CHAMFER_OBJ', 'ARRAY_OBJ', 'EXPLODE_OBJ'],
            },
            {
              id: 'pnl_annotation',
              label: 'Annotation',
              commands: ['DIM_LINEAR', 'DIM_ALIGNED', 'LEADER_CREATE', 'TEXT_STYLE_MGR', 'DIM_STYLE_MGR'],
              collapsibleOnMobile: true,
            },
            {
              id: 'pnl_layers',
              label: 'Layers',
              commands: ['LAYER_PROPS', 'LAYER_ON_ALL', 'LAYER_FREEZE', 'LAYER_LOCK', 'LAYER_MATCH'],
            },
            {
              id: 'pnl_block',
              label: 'Block',
              commands: ['BLOCK_INSERT', 'BLOCK_CREATE', 'BLOCK_EDITOR'],
              collapsibleOnMobile: true,
            },
            {
              id: 'pnl_utilities',
              label: 'Utilities',
              commands: ['INQ_DIST', 'INQ_AREA', 'ID_POINT', 'PURGE_UNUSED'],
              collapsibleOnMobile: true,
            },
          ],
        },
        {
          id: 'tab_insert',
          label: 'Insert',
          panels: [
            { id: 'pnl_ins_block', label: 'Block', commands: ['BLOCK_INSERT', 'RECENT_BLOCKS'] },
            { id: 'pnl_ins_ref', label: 'Reference', commands: ['XREF_ATTACH', 'IMAGE_ATTACH', 'PDF_ATTACH', 'DWG_ATTACH'] },
            { id: 'pnl_ins_loc', label: 'Location', commands: ['GEO_SET_LOCATION', 'POINT_CLOUD_ATTACH'] },
            { id: 'pnl_ins_imp', label: 'Import', commands: ['IMPORT_DXF', 'IMPORT_LANDXML', 'IMPORT_CSV_POINTS'] },
          ],
        },
        {
          id: 'tab_annotate',
          label: 'Annotate',
          panels: [
            { id: 'pnl_ann_text', label: 'Text', commands: ['MTEXT_CREATE', 'TEXT_STYLE_MGR'] },
            { id: 'pnl_ann_dim', label: 'Dimensions', commands: ['DIM_LINEAR', 'DIM_ALIGNED', 'DIM_ANGULAR', 'DIM_ARC_LEN', 'DIM_RADIUS', 'DIM_ORDINATE'] },
            { id: 'pnl_ann_ldr', label: 'Leaders', commands: ['LEADER_CREATE', 'MLEADER_STYLE'], collapsibleOnMobile: true },
            { id: 'pnl_ann_tbl', label: 'Tables', commands: ['TABLE_CREATE', 'TABLE_STYLE'], collapsibleOnMobile: true },
          ],
        },
        {
          id: 'tab_parametric',
          label: 'Parametric',
          panels: [
            { id: 'pnl_param', label: 'Constraints', commands: ['PARAM_GEOMETRIC', 'PARAM_DIMENSIONAL', 'PARAM_MANAGER'] },
          ],
        },
        {
          id: 'tab_view',
          label: 'View',
          panels: [
            { id: 'pnl_view', label: 'View', commands: ['VIEW_REGEN', 'VIEWPORT_CONFIG', 'VISUAL_STYLE', 'UCS_WORLD', 'PALETTE_TOGGLE', 'TOOLSPACE_TOGGLE', 'CMDLINE_TOGGLE'] },
          ],
        },
        {
          id: 'tab_manage',
          label: 'Manage',
          panels: [
            { id: 'pnl_manage', label: 'Automation', commands: ['LISP_LOAD', 'SCRIPT_RUN', 'ACTION_RECORDER', 'CUI_CUSTOMIZE'] },
          ],
        },
        {
          id: 'tab_output',
          label: 'Output',
          panels: [
            { id: 'pnl_output', label: 'Plot & Export', commands: ['PLOT_BATCH', 'EXPORT_PDF', 'EXPORT_DWG', 'EXPORT_DXF', 'PAGE_SETUP'] },
          ],
        },
      ],
    },
    civil3d_rail_highway: {
      tabs: [
        {
          id: 'tab_home',
          label: 'Home',
          panels: [
            { id: 'pnl_draw', label: 'Draw', commands: ['LINE_CREATE', 'PLINE_CREATE', 'ARC_CREATE'] },
            { id: 'pnl_modify', label: 'Modify', commands: ['MOVE_OBJ', 'TRIM_OBJ', 'OFFSET_OBJ'] },
            { id: 'pnl_layers', label: 'Layers', commands: ['LAYER_PROPS', 'LAYER_MATCH'] },
          ],
        },
        {
          id: 'tab_alignment',
          label: 'Alignment',
          panels: [
            { id: 'pnl_align_create', label: 'Create Design', commands: ['ALIGN_FROM_LAYOUT', 'ALIGN_FROM_POLYLINE', 'ALIGN_CREATE_PI', 'ALIGN_REVERSE_DIR'] },
            { id: 'pnl_align_edit', label: 'Modify', commands: ['ALIGN_GEOM_EDITOR', 'ALIGN_OFFSET_CREATE', 'ALIGN_STATION_OFFSET_EDIT'] },
            { id: 'pnl_align_labels', label: 'Labels & Tables', commands: ['ALIGN_LABEL_ADD', 'ALIGN_TABLE_CURVES', 'ALIGN_TABLE_PI'], collapsibleOnMobile: true },
          ],
        },
        {
          id: 'tab_profile',
          label: 'Profile',
          panels: [
            { id: 'pnl_prof_create', label: 'Create Design', commands: ['PROF_SURFACE_CREATE', 'PROF_VIEW_CREATE', 'PROF_LAYOUT_CREATE', 'PROF_SUPERIMPOSE'] },
            { id: 'pnl_prof_edit', label: 'Modify', commands: ['PROF_PVI_EDITOR', 'PROF_VERTICAL_CURVE_EDIT', 'PROF_DATA_BANDS'] },
            { id: 'pnl_prof_labels', label: 'Labels', commands: ['PROF_GRADE_BREAK_LABEL', 'PROF_CREST_SAG_LABEL'], collapsibleOnMobile: true },
          ],
        },
        {
          id: 'tab_corridors',
          label: 'Corridors',
          panels: [
            { id: 'pnl_corr_create', label: 'Create Design', commands: ['CORRIDOR_CREATE', 'ASSEMBLY_CREATE', 'SUBASSEMBLY_CATALOG'] },
            { id: 'pnl_corr_mod', label: 'Modify', commands: ['CORRIDOR_REBUILD', 'CORRIDOR_REGION_EDIT', 'CORRIDOR_TARGETS'] },
            { id: 'pnl_corr_sec', label: 'Section Views', commands: ['SAMPLE_LINES_CREATE', 'SECTION_VIEWS_CREATE', 'SECTION_SHEET_PLOT'], collapsibleOnMobile: true },
          ],
        },
        {
          id: 'tab_surfaces',
          label: 'Surfaces',
          panels: [
            { id: 'pnl_surf', label: 'Surfaces', commands: ['SURF_CREATE_TIN', 'SURF_ADD_POINTS', 'SURF_CONTOUR_STYLE', 'SURF_BOUNDARY_ADD'] },
          ],
        },
        {
          id: 'tab_analyze',
          label: 'Analyze',
          panels: [
            { id: 'pnl_analyze', label: 'Highway & Rail', commands: ['SUPERELEV_CALC', 'CANT_DESIGN_CALC', 'SIGHT_DISTANCE_CHECK', 'VOLUME_DASHBOARD', 'EARTHWORK_REPORT'] },
          ],
        },
        {
          id: 'tab_rail',
          label: 'Rail Design',
          panels: [
            { id: 'pnl_rail_geom', label: 'Track Geometry', commands: ['RAIL_CENTERLINE_CREATE', 'RAIL_TURN_OUT_PLACE', 'RAIL_CANT_DEFICIENCY', 'RAIL_TRANSITION_SPIRAL'] },
            { id: 'pnl_rail_std', label: 'Standards & Clearances', commands: ['RAIL_GAUGE_SET', 'RAIL_KINEMATIC_ENVELOPE', 'RAIL_GRADIENT_LIMIT'] },
            { id: 'pnl_rail_assets', label: 'Chainage & Assets', commands: ['RAIL_KM_POST_GEN', 'RAIL_SLEEPER_SPACING', 'RAIL_BRIDGE_TUNNEL_TAG'], collapsibleOnMobile: true },
          ],
        },
      ],
    },
  },
};

export interface ResolvedRibbonAction {
  command?: CadCommandId;
  studioTab?: 'objects' | 'surfaces' | 'pipes' | 'profiles' | 'assemblies' | 'data' | 'panorama';
}

export const RIBBON_COMMAND_MAP: Record<string, ResolvedRibbonAction> = {
  LINE_CREATE: { command: 'LINE' },
  PLINE_CREATE: { command: 'PLINE' },
  ARC_CREATE: { command: 'ARC' },
  CIRCLE_CREATE: { command: 'CIRCLE' },
  SPLINE_CREATE: { command: 'SPLINE' },
  HATCH_CREATE: { command: 'HATCH' },
  MTEXT_CREATE: { command: 'MTEXT' },
  MOVE_OBJ: { command: 'MOVE' },
  COPY_OBJ: { command: 'COPY' },
  ROTATE_OBJ: { command: 'ROTATE' },
  SCALE_OBJ: { command: 'SCALE' },
  TRIM_OBJ: { command: 'TRIM' },
  EXTEND_OBJ: { command: 'EXTEND' },
  OFFSET_OBJ: { command: 'OFFSET' },
  FILLET_OBJ: { command: 'FILLET' },
  CHAMFER_OBJ: { command: 'CHAMFER' },
  ARRAY_OBJ: { command: 'ARRAY' },
  EXPLODE_OBJ: { command: 'EXPLODE' },
  DIM_LINEAR: { command: 'DIMLINEAR' },
  DIM_ALIGNED: { command: 'DIMALIGNED' },
  DIM_ANGULAR: { command: 'DIMANGULAR' },
  DIM_ARC_LEN: { command: 'DIMARC' },
  DIM_RADIUS: { command: 'DIMRADIUS' },
  DIM_ORDINATE: { command: 'DIMORDINATE' },
  LEADER_CREATE: { command: 'LEADER' },
  TEXT_STYLE_MGR: { command: 'STYLE' },
  DIM_STYLE_MGR: { command: 'DIMSTYLE' },
  LAYER_PROPS: { command: 'LAYER' },
  LAYER_MATCH: { command: 'LAYMCUR' },
  LAYER_ON_ALL: { command: 'LAYON' },
  LAYER_FREEZE: { command: 'LAYFRZ' },
  LAYER_LOCK: { command: 'LAYLCK' },
  BLOCK_INSERT: { command: 'INSERT' },
  BLOCK_CREATE: { command: 'BLOCK' },
  INQ_DIST: { command: 'DIST' },
  INQ_AREA: { command: 'AREA' },
  ID_POINT: { command: 'ID' },
  PURGE_UNUSED: { command: 'PURGE' },
  GEO_SET_LOCATION: { command: 'GEOGRAPHICLOCATION' },
  IMPORT_CSV_POINTS: { command: 'COGOIMPORT' },
  IMPORT_LANDXML: { studioTab: 'data' },
  VIEW_REGEN: { command: 'REGEN' },
  UCS_WORLD: { command: 'UCS' },
  TABLE_CREATE: { command: 'TABLE' },
  ALIGN_FROM_LAYOUT: { command: 'CIVILALIGNMENT' },
  ALIGN_FROM_POLYLINE: { command: 'CIVILALIGNMENT' },
  ALIGN_CREATE_PI: { command: 'CIVILALIGNMENT' },
  ALIGN_GEOM_EDITOR: { studioTab: 'data' },
  ALIGN_LABEL_ADD: { studioTab: 'data' },
  ALIGN_TABLE_CURVES: { studioTab: 'data' },
  ALIGN_TABLE_PI: { studioTab: 'data' },
  PROF_SURFACE_CREATE: { command: 'CIVILPROFILE' },
  PROF_VIEW_CREATE: { studioTab: 'profiles' },
  PROF_LAYOUT_CREATE: { studioTab: 'profiles' },
  PROF_PVI_EDITOR: { studioTab: 'profiles' },
  PROF_VERTICAL_CURVE_EDIT: { studioTab: 'profiles' },
  PROF_DATA_BANDS: { studioTab: 'profiles' },
  CORRIDOR_CREATE: { command: 'CORRIDOR_3D' },
  ASSEMBLY_CREATE: { studioTab: 'assemblies' },
  SUBASSEMBLY_CATALOG: { studioTab: 'assemblies' },
  CORRIDOR_REBUILD: { command: 'CORRIDOR_3D' },
  SAMPLE_LINES_CREATE: { studioTab: 'profiles' },
  SECTION_VIEWS_CREATE: { studioTab: 'profiles' },
  SURF_CREATE_TIN: { command: 'TIN_SURFACE' },
  SURF_ADD_POINTS: { command: 'COGOIMPORT' },
  SURF_CONTOUR_STYLE: { studioTab: 'surfaces' },
  SURF_BOUNDARY_ADD: { studioTab: 'objects' },
  SUPERELEV_CALC: { studioTab: 'data' },
  CANT_DESIGN_CALC: { studioTab: 'data' },
  VOLUME_DASHBOARD: { studioTab: 'surfaces' },
  EARTHWORK_REPORT: { studioTab: 'surfaces' },
  RAIL_CENTERLINE_CREATE: { command: 'CIVILALIGNMENT' },
  RAIL_TURN_OUT_PLACE: { command: 'CIVILALIGNMENT' },
  RAIL_CANT_DEFICIENCY: { studioTab: 'data' },
  RAIL_TRANSITION_SPIRAL: { command: 'CIVILALIGNMENT' },
  RAIL_GAUGE_SET: { studioTab: 'assemblies' },
  RAIL_KINEMATIC_ENVELOPE: { studioTab: 'assemblies' },
  RAIL_GRADIENT_LIMIT: { studioTab: 'profiles' },
  RAIL_KM_POST_GEN: { studioTab: 'data' },
  RAIL_SLEEPER_SPACING: { studioTab: 'assemblies' },
  RAIL_BRIDGE_TUNNEL_TAG: { command: 'BOX' },
};

export function resolveCanonicalRibbonCommand(canonicalId: string): ResolvedRibbonAction | null {
  return RIBBON_COMMAND_MAP[canonicalId] || null;
}

/**
 * Responsive rule for Android/Tablet (< 900px):
 * Panels marked `collapsibleOnMobile` (Labels/Tables/Secondary) fold into overflow.
 */
export function partitionPanelsForViewport(
  panels: RibbonSchemaPanel[],
  viewportWidth: number
): { primaryPanels: RibbonSchemaPanel[]; overflowPanels: RibbonSchemaPanel[] } {
  if (viewportWidth >= 900) {
    return { primaryPanels: panels, overflowPanels: [] };
  }
  const primaryPanels: RibbonSchemaPanel[] = [];
  const overflowPanels: RibbonSchemaPanel[] = [];
  for (const p of panels) {
    if (p.collapsibleOnMobile) overflowPanels.push(p);
    else primaryPanels.push(p);
  }
  return { primaryPanels, overflowPanels };
}
