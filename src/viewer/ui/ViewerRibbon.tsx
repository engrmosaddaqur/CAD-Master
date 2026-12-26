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
  markupActive?: boolean;
  compareActive?: boolean;
  findOpen?: boolean;
  onChangeTab: (tab: ViewerRibbonTab) => void;
  onToggleCollapse: () => void;
  onOpenFile: () => void;
  onSaveCopy: () => void;
  onSetMode: (mode: ViewerRibbonMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomExtents: () => void;
  onTogglePanel: (id: ViewerPanelId) => void;
  onResetLayout: () => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onExportDxf: () => void;
  onPrint: () => void;
  onBatchPlot: () => void;
  onToggleMarkup: () => void;
  onOpenFindText: () => void;
  onOpenOrbit3D: () => void;
  onCompareDrawings: () => void;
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
  onClick: () => void;
}> = ({ icon, label, active, onClick }) => (
  <button
    type="button"
    title={label}
    onClick={onClick}
    className={`h-[50px] min-w-[54px] px-2 rounded-md flex flex-col items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'bg-teal-500/20 text-teal-200 border border-teal-400/50'
        : 'text-slate-200 hover:text-white hover:bg-slate-800 border border-transparent'
    }`}
  >
    {icon}
    <span className="text-[10.5px] font-medium leading-none">{label}</span>
  </button>
);

export const ViewerRibbon: React.FC<ViewerRibbonProps> = ({
  activeTab,
  collapsed,
  interactionMode,
  panelsOpen,
  markupActive = false,
  compareActive = false,
  findOpen = false,
  onChangeTab,
  onToggleCollapse,
  onOpenFile,
  onSaveCopy,
  onSetMode,
  onZoomIn,
  onZoomOut,
  onZoomExtents,
  onTogglePanel,
  onResetLayout,
  onExportCsv,
  onExportPdf,
  onExportDxf,
  onPrint,
  onBatchPlot,
  onToggleMarkup,
  onOpenFindText,
  onOpenOrbit3D,
  onCompareDrawings,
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
                <RibbonBtn icon={<ViewerSaveIcon size={18} />} label="Save Copy" onClick={onSaveCopy} />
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
                  active={markupActive}
                  onClick={onToggleMarkup}
                />
                <RibbonBtn
                  icon={<ViewerSearchIcon size={18} />}
                  label="Find Text"
                  active={findOpen}
                  onClick={onOpenFindText}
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
                  onClick={onOpenOrbit3D}
                />
                <RibbonBtn
                  icon={<ViewerCompareIcon size={18} />}
                  label="Compare"
                  active={compareActive}
                  onClick={onCompareDrawings}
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
                  onClick={onPrint}
                />
                <RibbonBtn
                  icon={<ViewerExportIcon size={18} />}
                  label="Export PDF"
                  onClick={onExportPdf}
                />
                <RibbonBtn
                  icon={<ViewerSaveIcon size={18} />}
                  label="Export DXF"
                  onClick={onExportDxf}
                />
              </RibbonGroup>
              <RibbonGroup label="Publish">
                <RibbonBtn
                  icon={<ViewerCompareIcon size={18} />}
                  label="Batch Plot"
                  onClick={onBatchPlot}
                />
              </RibbonGroup>
            </>
          )}
        </div>
      )}
    </div>
  );
};
