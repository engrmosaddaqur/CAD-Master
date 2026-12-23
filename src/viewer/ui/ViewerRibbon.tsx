import React from 'react';
import type { ViewerPanelId } from './viewerLayout';
import {
  ViewerAngleIcon,
  ViewerAreaIcon,
  ViewerCalibrateIcon,
  ViewerChevronDownIcon,
  ViewerChevronUpIcon,
  ViewerCompareIcon,
  ViewerCubeIcon,
  ViewerDistanceIcon,
  ViewerExportIcon,
  ViewerExtentsIcon,
  ViewerLayersIcon,
  ViewerMarkupIcon,
  ViewerMeasureListIcon,
  ViewerOpenIcon,
  ViewerPanIcon,
  ViewerPolylineDistIcon,
  ViewerPrintIcon,
  ViewerPropertiesIcon,
  ViewerRadiusIcon,
  ViewerSaveIcon,
  ViewerSearchIcon,
  ViewerSelectIcon,
  ViewerZoomInIcon,
  ViewerZoomOutIcon,
} from './ViewerIcons';

export type ViewerRibbonTab = 'home' | 'view' | 'measure' | 'output';
export type ViewerRibbonMode =
  | 'select'
  | 'pan'
  | 'measure_distance'
  | 'measure_polyline'
  | 'measure_area'
  | 'measure_angle'
  | 'measure_radius'
  | 'calibrate';

interface ViewerRibbonProps {
  activeTab: ViewerRibbonTab;
  collapsed: boolean;
  interactionMode: ViewerRibbonMode;
  panelsOpen: Record<ViewerPanelId, boolean>;
  onChangeTab: (tab: ViewerRibbonTab) => void;
  onToggleCollapse: () => void;
  onOpenFile: () => void;
  onSetMode: (mode: ViewerRibbonMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomExtents: () => void;
  onTogglePanel: (id: ViewerPanelId) => void;
  onResetLayout: () => void;
  onExportCsv: () => void;
  onComingSoon: (feature: string) => void;
}

const RibbonGroup: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="flex flex-col justify-between px-3 border-r border-slate-800/90 last:border-r-0 shrink-0">
    <div className="flex items-center gap-1.5 flex-1">{children}</div>
    <div className="text-[10px] text-slate-500 text-center pb-1 whitespace-nowrap">{label}</div>
  </div>
);

const RibbonBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  soon?: boolean;
  onClick: () => void;
}> = ({ icon, label, active, soon, onClick }) => (
  <button
    type="button"
    title={soon ? `${label} — Coming soon` : label}
    onClick={onClick}
    className={`h-[50px] min-w-[54px] px-2 rounded-md flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'bg-teal-500/20 text-teal-200 border border-teal-400/50'
        : soon
          ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50 border border-transparent'
          : 'text-slate-200 hover:text-white hover:bg-slate-800 border border-transparent'
    }`}
  >
    {icon}
    <span className="text-[10.5px] font-medium leading-none">
      {label}
    </span>
    {soon && <span className="text-[8.5px] text-slate-500 leading-none">Soon</span>}
  </button>
);

export const ViewerRibbon: React.FC<ViewerRibbonProps> = ({
  activeTab,
  collapsed,
  interactionMode,
  panelsOpen,
  onChangeTab,
  onToggleCollapse,
  onOpenFile,
  onSetMode,
  onZoomIn,
  onZoomOut,
  onZoomExtents,
  onTogglePanel,
  onResetLayout,
  onExportCsv,
  onComingSoon,
}) => {
  const tabs: Array<{ id: ViewerRibbonTab; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'view', label: 'View' },
    { id: 'measure', label: 'Measure' },
    { id: 'output', label: 'Output' },
  ];

  return (
    <div className="bg-[#111927] border-b border-slate-800 shrink-0">
      {/* Ribbon Tab Strip */}
      <div className="h-8 px-2 flex items-center justify-between border-b border-slate-800/80 bg-[#0f1622]">
        <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const active = t.id === activeTab && !collapsed;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (collapsed) onToggleCollapse();
                  onChangeTab(t.id);
                }}
                className={`h-7 px-3.5 text-[11.5px] font-medium rounded-t whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  active
                    ? 'bg-[#111927] text-teal-300 border-teal-400'
                    : 'text-slate-400 hover:text-slate-200 border-transparent hover:bg-slate-800/50'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand ribbon' : 'Collapse ribbon'}
          aria-label={collapsed ? 'Expand ribbon' : 'Collapse ribbon'}
          className="h-6 w-6 rounded flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
        >
          {collapsed ? <ViewerChevronDownIcon size={13} /> : <ViewerChevronUpIcon size={13} />}
        </button>
      </div>

      {/* Ribbon Content */}
      {!collapsed && (
        <div className="h-[74px] flex items-stretch overflow-x-auto no-scrollbar">
          {activeTab === 'home' && (
            <>
              <RibbonGroup label="File">
                <RibbonBtn icon={<ViewerOpenIcon size={18} />} label="Open" onClick={onOpenFile} />
                <RibbonBtn
                  icon={<ViewerSaveIcon size={18} />}
                  label="Save Copy"
                  soon
                  onClick={() => onComingSoon('Save Copy')}
                />
              </RibbonGroup>
              <RibbonGroup label="Navigate">
                <RibbonBtn
                  icon={<ViewerSelectIcon size={18} />}
                  label="Select"
                  active={interactionMode === 'select'}
                  onClick={() => onSetMode('select')}
                />
                <RibbonBtn
                  icon={<ViewerPanIcon size={18} />}
                  label="Pan"
                  active={interactionMode === 'pan'}
                  onClick={() => onSetMode('pan')}
                />
                <RibbonBtn icon={<ViewerZoomInIcon size={18} />} label="Zoom In" onClick={onZoomIn} />
                <RibbonBtn icon={<ViewerZoomOutIcon size={18} />} label="Zoom Out" onClick={onZoomOut} />
                <RibbonBtn icon={<ViewerExtentsIcon size={18} />} label="Extents" onClick={onZoomExtents} />
              </RibbonGroup>
              <RibbonGroup label="Panels">
                <RibbonBtn
                  icon={<ViewerLayersIcon size={18} />}
                  label="Layers"
                  active={panelsOpen.layers}
                  onClick={() => onTogglePanel('layers')}
                />
                <RibbonBtn
                  icon={<ViewerPropertiesIcon size={18} />}
                  label="Properties"
                  active={panelsOpen.properties}
                  onClick={() => onTogglePanel('properties')}
                />
                <RibbonBtn
                  icon={<ViewerMeasureListIcon size={18} />}
                  label="Measure Log"
                  active={panelsOpen.measurements}
                  onClick={() => onTogglePanel('measurements')}
                />
              </RibbonGroup>
              <RibbonGroup label="Review">
                <RibbonBtn
                  icon={<ViewerMarkupIcon size={18} />}
                  label="Markup"
                  soon
                  onClick={() => onComingSoon('Redline & Markup')}
                />
                <RibbonBtn
                  icon={<ViewerSearchIcon size={18} />}
                  label="Find Text"
                  soon
                  onClick={() => onComingSoon('Find Text')}
                />
              </RibbonGroup>
            </>
          )}

          {activeTab === 'view' && (
            <>
              <RibbonGroup label="Zoom">
                <RibbonBtn icon={<ViewerZoomInIcon size={18} />} label="Zoom In" onClick={onZoomIn} />
                <RibbonBtn icon={<ViewerZoomOutIcon size={18} />} label="Zoom Out" onClick={onZoomOut} />
                <RibbonBtn icon={<ViewerExtentsIcon size={18} />} label="Extents" onClick={onZoomExtents} />
                <RibbonBtn
                  icon={<ViewerPanIcon size={18} />}
                  label="Pan"
                  active={interactionMode === 'pan'}
                  onClick={() => onSetMode('pan')}
                />
              </RibbonGroup>
              <RibbonGroup label="Windows">
                <RibbonBtn
                  icon={<ViewerLayersIcon size={18} />}
                  label="Layers"
                  active={panelsOpen.layers}
                  onClick={() => onTogglePanel('layers')}
                />
                <RibbonBtn
                  icon={<ViewerPropertiesIcon size={18} />}
                  label="Properties"
                  active={panelsOpen.properties}
                  onClick={() => onTogglePanel('properties')}
                />
                <RibbonBtn
                  icon={<ViewerMeasureListIcon size={18} />}
                  label="Reset Layout"
                  onClick={onResetLayout}
                />
              </RibbonGroup>
              <RibbonGroup label="3D & Compare">
                <RibbonBtn
                  icon={<ViewerCubeIcon size={18} />}
                  label="3D Orbit"
                  soon
                  onClick={() => onComingSoon('3D Orbit View')}
                />
                <RibbonBtn
                  icon={<ViewerCompareIcon size={18} />}
                  label="Compare"
                  soon
                  onClick={() => onComingSoon('Drawing Compare')}
                />
              </RibbonGroup>
            </>
          )}

          {activeTab === 'measure' && (
            <>
              <RibbonGroup label="Measure Tools">
                <RibbonBtn
                  icon={<ViewerDistanceIcon size={18} />}
                  label="Distance"
                  active={interactionMode === 'measure_distance'}
                  onClick={() => onSetMode('measure_distance')}
                />
                <RibbonBtn
                  icon={<ViewerPolylineDistIcon size={18} />}
                  label="Polyline"
                  active={interactionMode === 'measure_polyline'}
                  onClick={() => onSetMode('measure_polyline')}
                />
                <RibbonBtn
                  icon={<ViewerAreaIcon size={18} />}
                  label="Area"
                  active={interactionMode === 'measure_area'}
                  onClick={() => onSetMode('measure_area')}
                />
                <RibbonBtn
                  icon={<ViewerAngleIcon size={18} />}
                  label="Angle"
                  active={interactionMode === 'measure_angle'}
                  onClick={() => onSetMode('measure_angle')}
                />
                <RibbonBtn
                  icon={<ViewerRadiusIcon size={18} />}
                  label="Rad / Dia"
                  active={interactionMode === 'measure_radius'}
                  onClick={() => onSetMode('measure_radius')}
                />
              </RibbonGroup>
              <RibbonGroup label="Scale">
                <RibbonBtn
                  icon={<ViewerCalibrateIcon size={18} />}
                  label="Calibrate"
                  active={interactionMode === 'calibrate'}
                  onClick={() => onSetMode('calibrate')}
                />
              </RibbonGroup>
              <RibbonGroup label="Results">
                <RibbonBtn
                  icon={<ViewerMeasureListIcon size={18} />}
                  label="Panel"
                  active={panelsOpen.measurements}
                  onClick={() => onTogglePanel('measurements')}
                />
                <RibbonBtn
                  icon={<ViewerExportIcon size={18} />}
                  label="Export CSV"
                  onClick={onExportCsv}
                />
              </RibbonGroup>
            </>
          )}

          {activeTab === 'output' && (
            <>
              <RibbonGroup label="Plot">
                <RibbonBtn
                  icon={<ViewerPrintIcon size={18} />}
                  label="Print Sheet"
                  soon
                  onClick={() => onComingSoon('Print / Plot Sheet')}
                />
                <RibbonBtn
                  icon={<ViewerExportIcon size={18} />}
                  label="Export PDF"
                  soon
                  onClick={() => onComingSoon('Export to PDF')}
                />
                <RibbonBtn
                  icon={<ViewerSaveIcon size={18} />}
                  label="Export DXF"
                  soon
                  onClick={() => onComingSoon('Export DXF')}
                />
              </RibbonGroup>
              <RibbonGroup label="Publish">
                <RibbonBtn
                  icon={<ViewerCompareIcon size={18} />}
                  label="Batch Plot"
                  soon
                  onClick={() => onComingSoon('Batch Plot')}
                />
              </RibbonGroup>
            </>
          )}
        </div>
      )}
    </div>
  );
};
