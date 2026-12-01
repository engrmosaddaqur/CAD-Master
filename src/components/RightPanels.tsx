import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Snowflake,
  Plus,
  Trash2,
  Check,
  Search,
  Crosshair,
  Box,
  Layers,
  Sliders,
  Compass,
  FolderSearch,
} from 'lucide-react';
import {
  getEntityGeometricSummary,
  radToDeg,
  degToRad,
} from '../engine/math';
import { PAPER_DIMENSIONS_MM } from '../engine/pdfPrint';
import type {
  CadEntity,
  DrawingDocument,
  HatchPatternName,
  Layer,
  LinetypeName,
  PaperSizeName,
  UnitName,
} from '../engine/types';

export type RightPanelTab = 'layers' | 'properties' | 'blocks' | 'design' | 'explorer';

interface RightPanelsProps {
  doc: DrawingDocument;
  activeTab: RightPanelTab;
  onChangeTab: (tab: RightPanelTab) => void;
  selectedIds: Set<string>;
  onSelectIds: (ids: Set<string>) => void;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onInsertBlock: (blockName: string, scale: number, rotation: number) => void;
  onCreateBlockFromSelection: () => void;
  onZoomToEntity: (entity: CadEntity) => void;
  onClose?: () => void;
}

const LINETYPES: LinetypeName[] = ['Continuous', 'Dashed', 'Center', 'Hidden', 'Phantom', 'DashDot'];
const LINEWEIGHTS = [0.13, 0.18, 0.25, 0.35, 0.5, 0.7, 1.0];
const CAD_COLORS = [
  '#ffffff',
  '#ef4444',
  '#facc15',
  '#4ade80',
  '#22d3ee',
  '#38bdf8',
  '#a78bfa',
  '#fb923c',
  '#e879f9',
  '#94a3b8',
];

export const RightPanels: React.FC<RightPanelsProps> = ({
  doc,
  activeTab,
  onChangeTab,
  selectedIds,
  onSelectIds,
  onUpdateDocument,
  onInsertBlock,
  onCreateBlockFromSelection,
  onZoomToEntity,
}) => {
  const [newLayerName, setNewLayerName] = useState('');
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [editingLayerName, setEditingLayerName] = useState('');
  const [blockScale, setBlockScale] = useState(1);
  const [blockRot, setBlockRot] = useState(0);
  const [explorerFilter, setExplorerFilter] = useState('');
  const [explorerTypeFilter, setExplorerTypeFilter] = useState<string>('ALL');

  const selectedEntities = doc.entities.filter((e) => selectedIds.has(e.id));
  const primaryEntity = selectedEntities.length === 1 ? selectedEntities[0] : null;

  const handleAddLayer = () => {
    const clean = newLayerName.trim() || `LAYER_${doc.layers.length + 1}`;
    if (doc.layers.some((l) => l.name.toLowerCase() === clean.toLowerCase())) return;
    const id = `L_${Date.now().toString(36)}`;
    const color = CAD_COLORS[doc.layers.length % CAD_COLORS.length];
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: [
          ...prev.layers,
          {
            id,
            name: clean,
            color,
            linetype: 'Continuous',
            lineweight: 0.25,
            transparency: 0,
            visible: true,
            frozen: false,
            locked: false,
          },
        ],
        activeLayerId: id,
      }),
      true
    );
    setNewLayerName('');
  };

  const updateLayer = (id: string, patch: Partial<Layer>) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }),
      true
    );
  };

  const deleteLayer = (id: string) => {
    if (id === '0' || doc.layers.length <= 1) return;
    onUpdateDocument(
      (prev) => ({
        ...prev,
        layers: prev.layers.filter((l) => l.id !== id),
        activeLayerId: prev.activeLayerId === id ? '0' : prev.activeLayerId,
        entities: prev.entities.map((e) => (e.layerId === id ? { ...e, layerId: '0' } : e)),
      }),
      true
    );
  };

  const updateSelectedEntities = (updater: (ent: CadEntity) => CadEntity) => {
    onUpdateDocument(
      (prev) => ({
        ...prev,
        entities: prev.entities.map((e) => (selectedIds.has(e.id) ? updater(e) : e)),
      }),
      true
    );
  };

  const tabs: Array<{ id: RightPanelTab; label: string; icon: React.ReactNode }> = [
    { id: 'layers', label: 'Layers', icon: <Layers size={13} /> },
    { id: 'properties', label: 'Props', icon: <Sliders size={13} /> },
    { id: 'blocks', label: 'Blocks', icon: <Box size={13} /> },
    { id: 'design', label: 'Design', icon: <Compass size={13} /> },
    { id: 'explorer', label: 'Explore', icon: <FolderSearch size={13} /> },
  ];

  const activeLayout = doc.layouts.find((l) => l.id === doc.activeLayoutId) || doc.layouts[0];

  return (
    <div className="flex flex-col h-full bg-[#22262f] border-l border-[#343b48] text-xs text-[#d6dbe4] select-none">
      {/* Docking Panel Tab Strip */}
      <div className="grid grid-cols-5 border-b border-[#343b48] bg-[#1b1e25]">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => onChangeTab(t.id)}
            title={t.label}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors border-b-2 ${
              activeTab === t.id
                ? 'bg-[#252a35] text-[#38bdf8] border-[#38bdf8]'
                : 'text-[#94a3b8] border-transparent hover:text-[#e2e8f0] hover:bg-[#22262f]'
            }`}
          >
            {t.icon}
            <span className="truncate">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto cad-scroll p-2.5 space-y-2.5">
        {activeTab === 'layers' && (
          <div className="space-y-2">
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={newLayerName}
                onChange={(e) => setNewLayerName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddLayer()}
                placeholder="New layer name..."
                className="flex-1 min-w-0 bg-[#15181e] border border-[#363d4a] rounded px-2 py-1 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
              />
              <button
                onClick={handleAddLayer}
                title="Create New Layer"
                className="px-2 py-1 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3e4756] rounded text-xs font-medium flex items-center gap-1 transition-colors"
              >
                <Plus size={13} />
                Add
              </button>
            </div>

            <div className="space-y-1">
              {doc.layers.map((layer) => {
                const isCurrent = doc.activeLayerId === layer.id;
                const count = doc.entities.filter((e) => e.layerId === layer.id).length;
                return (
                  <div
                    key={layer.id}
                    className={`rounded border p-1.5 transition-colors ${
                      isCurrent
                        ? 'bg-[#2a313d] border-[#38bdf8]/70'
                        : 'bg-[#1c2028] border-[#2e3440] hover:border-[#434c5e]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        onClick={() =>
                          onUpdateDocument((prev) => ({ ...prev, activeLayerId: layer.id }), false)
                        }
                        title="Set Current Layer"
                        className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-sm flex items-center justify-center border ${
                            isCurrent
                              ? 'bg-[#38bdf8] border-[#38bdf8] text-[#0f172a]'
                              : 'border-[#475569] text-transparent'
                          }`}
                        >
                          <Check size={10} strokeWidth={3} />
                        </span>
                        <input
                          type="color"
                          value={layer.color}
                          onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                          onClick={(e) => e.stopPropagation()}
                          title="Layer Color"
                          className="w-3.5 h-3.5 rounded-sm border-0 bg-transparent p-0 cursor-pointer shrink-0"
                        />
                        {editingLayerId === layer.id ? (
                          <input
                            autoFocus
                            value={editingLayerName}
                            onChange={(e) => setEditingLayerName(e.target.value)}
                            onBlur={() => {
                              if (editingLayerName.trim()) {
                                updateLayer(layer.id, { name: editingLayerName.trim() });
                              }
                              setEditingLayerId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (editingLayerName.trim()) {
                                  updateLayer(layer.id, { name: editingLayerName.trim() });
                                }
                                setEditingLayerId(null);
                              }
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-[#111318] border border-[#38bdf8] px-1 py-0.5 text-xs text-white rounded w-24"
                          />
                        ) : (
                          <span
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              if (layer.id !== '0') {
                                setEditingLayerId(layer.id);
                                setEditingLayerName(layer.name);
                              }
                            }}
                            className="truncate font-medium text-[#e2e8f0]"
                          >
                            {layer.name}
                          </span>
                        )}
                        <span className="text-[10px] text-[#64748b] tabular-nums shrink-0">({count})</span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => updateLayer(layer.id, { visible: !layer.visible })}
                          title={layer.visible ? 'Turn Layer Off' : 'Turn Layer On'}
                          className={`p-1 rounded hover:bg-[#333b49] ${
                            layer.visible ? 'text-[#facc15]' : 'text-[#475569]'
                          }`}
                        >
                          {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                        </button>
                        <button
                          onClick={() => updateLayer(layer.id, { frozen: !layer.frozen })}
                          title={layer.frozen ? 'Thaw Layer' : 'Freeze Layer'}
                          className={`p-1 rounded hover:bg-[#333b49] ${
                            layer.frozen ? 'text-[#38bdf8]' : 'text-[#64748b]'
                          }`}
                        >
                          <Snowflake size={12} />
                        </button>
                        <button
                          onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
                          title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                          className={`p-1 rounded hover:bg-[#333b49] ${
                            layer.locked ? 'text-[#ef4444]' : 'text-[#64748b]'
                          }`}
                        >
                          {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                        </button>
                        {layer.id !== '0' && (
                          <button
                            onClick={() => deleteLayer(layer.id)}
                            title="Delete Layer"
                            className="p-1 rounded hover:bg-[#3f2629] text-[#94a3b8] hover:text-[#f87171]"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Layer Linetype / Lineweight / Transparency row */}
                    <div className="grid grid-cols-3 gap-1 mt-1.5 pt-1.5 border-t border-[#2c3340] text-[10px]">
                      <select
                        value={layer.linetype}
                        onChange={(e) =>
                          updateLayer(layer.id, { linetype: e.target.value as LinetypeName })
                        }
                        title="Layer Linetype"
                        className="bg-[#15181e] border border-[#313846] rounded px-1 py-0.5 text-[#cbd5e1]"
                      >
                        {LINETYPES.map((lt) => (
                          <option key={lt} value={lt}>
                            {lt}
                          </option>
                        ))}
                      </select>
                      <select
                        value={layer.lineweight}
                        onChange={(e) =>
                          updateLayer(layer.id, { lineweight: parseFloat(e.target.value) })
                        }
                        title="Layer Lineweight (mm)"
                        className="bg-[#15181e] border border-[#313846] rounded px-1 py-0.5 text-[#cbd5e1] tabular-nums"
                      >
                        {LINEWEIGHTS.map((lw) => (
                          <option key={lw} value={lw}>
                            {lw.toFixed(2)} mm
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1 bg-[#15181e] border border-[#313846] rounded px-1">
                        <span className="text-[#64748b]">α</span>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          step={5}
                          value={layer.transparency}
                          onChange={(e) =>
                            updateLayer(layer.id, {
                              transparency: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                            })
                          }
                          title="Transparency (%)"
                          className="w-full bg-transparent text-[#cbd5e1] text-right tabular-nums focus:outline-none"
                        />
                        <span className="text-[#64748b]">%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'properties' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-[#343b48] pb-1.5">
              <span className="font-semibold text-[#e2e8f0]">
                {selectedEntities.length === 0
                  ? 'No Selection (Defaults)'
                  : selectedEntities.length === 1
                    ? `Object: ${primaryEntity!.type.toUpperCase()}`
                    : `${selectedEntities.length} Objects Selected`}
              </span>
              {selectedEntities.length > 0 && (
                <button
                  onClick={() => onSelectIds(new Set())}
                  className="text-[11px] text-[#38bdf8] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            {selectedEntities.length > 0 ? (
              <div className="space-y-2">
                {/* General Properties */}
                <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                  <div className="text-[10px] font-semibold text-[#94a3b8]">GENERAL</div>
                  <PropRow label="Layer">
                    <select
                      value={primaryEntity ? primaryEntity.layerId : doc.activeLayerId}
                      onChange={(e) =>
                        updateSelectedEntities((ent) => ({ ...ent, layerId: e.target.value }))
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                    >
                      {doc.layers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </PropRow>
                  <PropRow label="Color">
                    <div className="flex items-center gap-1">
                      <select
                        value={primaryEntity?.color === 'BYLAYER' ? 'BYLAYER' : 'CUSTOM'}
                        onChange={(e) =>
                          updateSelectedEntities((ent) => ({
                            ...ent,
                            color: e.target.value === 'BYLAYER' ? 'BYLAYER' : '#ffffff',
                          }))
                        }
                        className="flex-1 bg-[#13161c] border border-[#343b48] rounded px-1 py-0.5 text-white"
                      >
                        <option value="BYLAYER">ByLayer</option>
                        <option value="CUSTOM">Custom</option>
                      </select>
                      {primaryEntity && primaryEntity.color !== 'BYLAYER' && (
                        <input
                          type="color"
                          value={primaryEntity.color}
                          onChange={(e) =>
                            updateSelectedEntities((ent) => ({ ...ent, color: e.target.value }))
                          }
                          className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                        />
                      )}
                    </div>
                  </PropRow>
                  <PropRow label="Linetype">
                    <select
                      value={primaryEntity?.linetype || 'BYLAYER'}
                      onChange={(e) =>
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          linetype: e.target.value as LinetypeName | 'BYLAYER',
                        }))
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                    >
                      <option value="BYLAYER">ByLayer</option>
                      {LINETYPES.map((lt) => (
                        <option key={lt} value={lt}>
                          {lt}
                        </option>
                      ))}
                    </select>
                  </PropRow>
                  <PropRow label="Lineweight">
                    <select
                      value={primaryEntity?.lineweight ?? -1}
                      onChange={(e) =>
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          lineweight: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                    >
                      <option value={-1}>ByLayer</option>
                      {LINEWEIGHTS.map((lw) => (
                        <option key={lw} value={lw}>
                          {lw.toFixed(2)} mm
                        </option>
                      ))}
                    </select>
                  </PropRow>
                  <PropRow label="Transp. %">
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={primaryEntity?.transparency ?? 0}
                      onChange={(e) =>
                        updateSelectedEntities((ent) => ({
                          ...ent,
                          transparency: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                        }))
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                    />
                  </PropRow>
                </div>

                {/* Geometry Inspector for Single Entity */}
                {primaryEntity && (
                  <GeometryInspector
                    entity={primaryEntity}
                    precision={doc.settings.precision}
                    onChange={(nextEnt) =>
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          entities: prev.entities.map((e) => (e.id === nextEnt.id ? nextEnt : e)),
                        }),
                        true
                      )
                    }
                  />
                )}
              </div>
            ) : (
              <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2.5 space-y-2 text-[#94a3b8]">
                <p>Select any object in Model Space to inspect and edit its exact coordinates, dimensions, and display properties.</p>
                <div className="pt-2 border-t border-[#2f3643] space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span>Active Layer:</span>
                    <span className="text-white font-medium">
                      {doc.layers.find((l) => l.id === doc.activeLayerId)?.name || '0'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Total Entities:</span>
                    <span className="text-white tabular-nums">{doc.entities.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Drawing Units:</span>
                    <span className="text-white">{doc.settings.units}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'blocks' && (
          <div className="space-y-2.5">
            <button
              onClick={onCreateBlockFromSelection}
              disabled={selectedIds.size === 0}
              className="w-full py-1.5 px-2 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] disabled:opacity-40 disabled:pointer-events-none border border-[#3e4756] rounded font-medium text-xs transition-colors"
            >
              Create Block from Selection ({selectedIds.size})
            </button>

            <div className="grid grid-cols-2 gap-1.5 bg-[#1b1f27] border border-[#2f3643] rounded p-2">
              <label className="text-[10px] text-[#94a3b8]">
                Insert Scale
                <input
                  type="number"
                  step={0.1}
                  min={0.01}
                  value={blockScale}
                  onChange={(e) => setBlockScale(Math.max(0.01, parseFloat(e.target.value) || 1))}
                  className="mt-0.5 w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </label>
              <label className="text-[10px] text-[#94a3b8]">
                Rotation (°)
                <input
                  type="number"
                  step={15}
                  value={blockRot}
                  onChange={(e) => setBlockRot(parseFloat(e.target.value) || 0)}
                  className="mt-0.5 w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              {Object.values(doc.blocks).map((blk) => (
                <div
                  key={blk.name}
                  className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#e2e8f0] truncate">{blk.name}</div>
                    <div className="text-[10px] text-[#94a3b8] truncate">
                      {blk.entities.length} objects · {blk.description || 'Reusable block'}
                    </div>
                  </div>
                  <button
                    onClick={() => onInsertBlock(blk.name, blockScale, blockRot)}
                    className="px-2 py-1 bg-[#38bdf8]/15 hover:bg-[#38bdf8] text-[#38bdf8] hover:text-[#0f172a] border border-[#38bdf8]/40 rounded text-[11px] font-medium shrink-0 transition-colors"
                  >
                    Insert
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'design' && (
          <div className="space-y-2.5">
            <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
              <div className="text-[10px] font-semibold text-[#94a3b8]">DRAWING UNITS & GRID</div>
              <PropRow label="Units">
                <select
                  value={doc.settings.units}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: { ...prev.settings, units: e.target.value as UnitName },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                >
                  <option value="mm">Millimeters (mm)</option>
                  <option value="cm">Centimeters (cm)</option>
                  <option value="m">Meters (m)</option>
                  <option value="in">Inches (in)</option>
                  <option value="ft">Feet (ft)</option>
                </select>
              </PropRow>
              <PropRow label="Precision">
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={doc.settings.precision}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          precision: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </PropRow>
              <PropRow label="Grid Step">
                <input
                  type="number"
                  min={1}
                  value={doc.settings.gridSpacing}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          gridSpacing: Math.max(1, Number(e.target.value) || 100),
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </PropRow>
              <PropRow label="Snap Step">
                <input
                  type="number"
                  min={1}
                  value={doc.settings.snapSpacing}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          snapSpacing: Math.max(1, Number(e.target.value) || 50),
                        },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                />
              </PropRow>
              <PropRow label="Polar Angle">
                <select
                  value={doc.settings.polarAngle}
                  onChange={(e) =>
                    onUpdateDocument(
                      (prev) => ({
                        ...prev,
                        settings: { ...prev.settings, polarAngle: Number(e.target.value) },
                      }),
                      false
                    )
                  }
                  className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                >
                  <option value={15}>15°</option>
                  <option value={30}>30°</option>
                  <option value={45}>45°</option>
                  <option value={90}>90°</option>
                </select>
              </PropRow>
            </div>

            {activeLayout && !activeLayout.isModel && (
              <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                <div className="text-[10px] font-semibold text-[#94a3b8]">
                  PAGE &amp; VIEWPORT SETUP ({activeLayout.name})
                </div>
                <PropRow label="Paper Size">
                  <select
                    value={activeLayout.paperSize}
                    onChange={(e) => {
                      const nextSize = e.target.value as PaperSizeName;
                      const dims = PAPER_DIMENSIONS_MM[nextSize];
                      const sw = activeLayout.orientation === 'landscape' ? dims.height : dims.width;
                      const sh = activeLayout.orientation === 'landscape' ? dims.width : dims.height;
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          layouts: prev.layouts.map((l) =>
                            l.id === activeLayout.id
                              ? {
                                  ...l,
                                  paperSize: nextSize,
                                  viewports: l.viewports.map((vp, idx) =>
                                    idx === 0
                                      ? { ...vp, x: 18, y: 18, width: Math.max(80, sw - 36), height: Math.max(60, sh - 56) }
                                      : vp
                                  ),
                                }
                              : l
                          ),
                        }),
                        false
                      );
                    }}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    {(['A4', 'A3', 'A2', 'A1', 'A0'] as PaperSizeName[]).map((ps) => (
                      <option key={ps} value={ps}>
                        ISO {ps}
                      </option>
                    ))}
                  </select>
                </PropRow>
                <PropRow label="Orientation">
                  <select
                    value={activeLayout.orientation}
                    onChange={(e) => {
                      const nextOri = e.target.value as 'landscape' | 'portrait';
                      const dims = PAPER_DIMENSIONS_MM[activeLayout.paperSize];
                      const sw = nextOri === 'landscape' ? dims.height : dims.width;
                      const sh = nextOri === 'landscape' ? dims.width : dims.height;
                      onUpdateDocument(
                        (prev) => ({
                          ...prev,
                          layouts: prev.layouts.map((l) =>
                            l.id === activeLayout.id
                              ? {
                                  ...l,
                                  orientation: nextOri,
                                  viewports: l.viewports.map((vp, idx) =>
                                    idx === 0
                                      ? { ...vp, x: 18, y: 18, width: Math.max(80, sw - 36), height: Math.max(60, sh - 56) }
                                      : vp
                                  ),
                                }
                              : l
                          ),
                        }),
                        false
                      );
                    }}
                    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                  >
                    <option value="landscape">Landscape</option>
                    <option value="portrait">Portrait</option>
                  </select>
                </PropRow>
                {activeLayout.viewports.length > 0 && (
                  <PropRow label="VP Scale">
                    <select
                      value={activeLayout.viewports[0].modelScale}
                      onChange={(e) => {
                        const nextScale = parseFloat(e.target.value);
                        const ratio = Math.round(1 / nextScale);
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            layouts: prev.layouts.map((l) =>
                              l.id === activeLayout.id
                                ? {
                                    ...l,
                                    titleBlock: { ...l.titleBlock, scaleLabel: `1:${ratio}` },
                                    viewports: l.viewports.map((vp, idx) =>
                                      idx === 0 ? { ...vp, modelScale: nextScale } : vp
                                    ),
                                  }
                                : l
                            ),
                          }),
                          false
                        );
                      }}
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums"
                    >
                      <option value={0.05}>1:20</option>
                      <option value={0.04}>1:25</option>
                      <option value={0.02}>1:50</option>
                      <option value={0.01}>1:100</option>
                      <option value={0.005}>1:200</option>
                      <option value={0.002}>1:500</option>
                    </select>
                  </PropRow>
                )}
              </div>
            )}

            {activeLayout && (
              <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
                <div className="text-[10px] font-semibold text-[#94a3b8]">
                  TITLE BLOCK ({activeLayout.name})
                </div>
                {(
                  [
                    ['projectTitle', 'Project'],
                    ['drawingTitle', 'Title'],
                    ['drawingNo', 'Dwg No.'],
                    ['revision', 'Revision'],
                    ['scaleLabel', 'Scale'],
                    ['drawnBy', 'Drawn By'],
                  ] as const
                ).map(([key, label]) => (
                  <PropRow key={key} label={label}>
                    <input
                      type="text"
                      value={activeLayout.titleBlock[key]}
                      onChange={(e) =>
                        onUpdateDocument(
                          (prev) => ({
                            ...prev,
                            layouts: prev.layouts.map((l) =>
                              l.id === activeLayout.id
                                ? { ...l, titleBlock: { ...l.titleBlock, [key]: e.target.value } }
                                : l
                            ),
                          }),
                          false
                        )
                      }
                      className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
                    />
                  </PropRow>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'explorer' && (
          <div className="space-y-2">
            <div className="relative">
              <Search size={12} className="absolute left-2 top-2 text-[#64748b]" />
              <input
                type="text"
                value={explorerFilter}
                onChange={(e) => setExplorerFilter(e.target.value)}
                placeholder="Filter by ID, layer, or text..."
                className="w-full bg-[#15181e] border border-[#343b48] rounded pl-6 pr-2 py-1 text-xs text-white placeholder-[#64748b]"
              />
            </div>

            <div className="flex items-center gap-1">
              <select
                value={explorerTypeFilter}
                onChange={(e) => setExplorerTypeFilter(e.target.value)}
                className="flex-1 bg-[#15181e] border border-[#343b48] rounded px-1.5 py-1 text-xs text-white"
              >
                <option value="ALL">All Types ({doc.entities.length})</option>
                {Array.from(new Set(doc.entities.map((e) => e.type))).map((t) => (
                  <option key={t} value={t}>
                    {t.toUpperCase()} ({doc.entities.filter((e) => e.type === t).length})
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  const matching = doc.entities.filter(
                    (e) => explorerTypeFilter === 'ALL' || e.type === explorerTypeFilter
                  );
                  onSelectIds(new Set(matching.map((e) => e.id)));
                }}
                title="Select All Matching"
                className="px-2 py-1 bg-[#2c3442] hover:bg-[#38bdf8] hover:text-[#0f172a] border border-[#3e4756] rounded text-[11px] font-medium"
              >
                Select All
              </button>
            </div>

            <div className="space-y-1 max-h-[420px] overflow-y-auto cad-scroll">
              {doc.entities
                .filter((e) => explorerTypeFilter === 'ALL' || e.type === explorerTypeFilter)
                .filter((e) => {
                  if (!explorerFilter.trim()) return true;
                  const q = explorerFilter.toLowerCase();
                  const layerName = doc.layers.find((l) => l.id === e.layerId)?.name || '';
                  const txt = 'text' in e ? e.text : 'blockName' in e ? e.blockName : '';
                  return (
                    e.type.toLowerCase().includes(q) ||
                    e.id.toLowerCase().includes(q) ||
                    layerName.toLowerCase().includes(q) ||
                    txt.toLowerCase().includes(q)
                  );
                })
                .slice(0, 120)
                .map((ent) => {
                  const layer = doc.layers.find((l) => l.id === ent.layerId);
                  const isSel = selectedIds.has(ent.id);
                  return (
                    <div
                      key={ent.id}
                      onClick={() => onSelectIds(new Set([ent.id]))}
                      className={`flex items-center justify-between gap-1 px-2 py-1 rounded border cursor-pointer ${
                        isSel
                          ? 'bg-[#2a3342] border-[#38bdf8]'
                          : 'bg-[#1b1f27] border-[#2c3340] hover:border-[#434c5e]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{ backgroundColor: layer?.color || '#fff' }}
                        />
                        <span className="font-medium text-[#e2e8f0] uppercase text-[10px]">
                          {ent.type}
                        </span>
                        <span className="text-[10px] text-[#94a3b8] truncate">
                          {'text' in ent
                            ? ent.text
                            : 'blockName' in ent
                              ? ent.blockName
                              : layer?.name}
                        </span>
                      </div>
                      <button
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onSelectIds(new Set([ent.id]));
                          onZoomToEntity(ent);
                        }}
                        title="Zoom to Entity"
                        className="p-0.5 text-[#94a3b8] hover:text-[#38bdf8]"
                      >
                        <Crosshair size={12} />
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const PropRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[78px_1fr] items-center gap-1.5">
    <span className="text-[11px] text-[#94a3b8] truncate">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
);

const NumInput: React.FC<{
  value: number;
  precision?: number;
  onCommit: (val: number) => void;
}> = ({ value, precision = 2, onCommit }) => (
  <input
    type="number"
    step="any"
    value={Number(value.toFixed(precision))}
    onChange={(e) => {
      const v = parseFloat(e.target.value);
      if (Number.isFinite(v)) onCommit(v);
    }}
    className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white tabular-nums font-mono-cad"
  />
);

const GeometryInspector: React.FC<{
  entity: CadEntity;
  precision: number;
  onChange: (next: CadEntity) => void;
}> = ({ entity, precision, onChange }) => {
  const summary = getEntityGeometricSummary(entity);

  return (
    <div className="bg-[#1b1f27] border border-[#2f3643] rounded p-2 space-y-1.5">
      <div className="text-[10px] font-semibold text-[#94a3b8]">GEOMETRY</div>

      {entity.type === 'line' && (
        <>
          <PropRow label="Start X">
            <NumInput
              value={entity.p1.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, p1: { ...entity.p1, x } })}
            />
          </PropRow>
          <PropRow label="Start Y">
            <NumInput
              value={entity.p1.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, p1: { ...entity.p1, y } })}
            />
          </PropRow>
          <PropRow label="End X">
            <NumInput
              value={entity.p2.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, p2: { ...entity.p2, x } })}
            />
          </PropRow>
          <PropRow label="End Y">
            <NumInput
              value={entity.p2.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, p2: { ...entity.p2, y } })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'circle' && (
        <>
          <PropRow label="Center X">
            <NumInput
              value={entity.center.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, center: { ...entity.center, x } })}
            />
          </PropRow>
          <PropRow label="Center Y">
            <NumInput
              value={entity.center.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, center: { ...entity.center, y } })}
            />
          </PropRow>
          <PropRow label="Radius">
            <NumInput
              value={entity.radius}
              precision={precision}
              onCommit={(r) => onChange({ ...entity, radius: Math.max(0.1, r) })}
            />
          </PropRow>
          <PropRow label="Diameter">
            <NumInput
              value={entity.radius * 2}
              precision={precision}
              onCommit={(d) => onChange({ ...entity, radius: Math.max(0.05, d / 2) })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'arc' && (
        <>
          <PropRow label="Center X">
            <NumInput
              value={entity.center.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, center: { ...entity.center, x } })}
            />
          </PropRow>
          <PropRow label="Center Y">
            <NumInput
              value={entity.center.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, center: { ...entity.center, y } })}
            />
          </PropRow>
          <PropRow label="Radius">
            <NumInput
              value={entity.radius}
              precision={precision}
              onCommit={(r) => onChange({ ...entity, radius: Math.max(0.1, r) })}
            />
          </PropRow>
          <PropRow label="Start Ang">
            <NumInput
              value={radToDeg(entity.startAngle)}
              precision={1}
              onCommit={(d) => onChange({ ...entity, startAngle: degToRad(d) })}
            />
          </PropRow>
          <PropRow label="End Ang">
            <NumInput
              value={radToDeg(entity.endAngle)}
              precision={1}
              onCommit={(d) => onChange({ ...entity, endAngle: degToRad(d) })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'rect' && (
        <>
          <PropRow label="Origin X">
            <NumInput
              value={Math.min(entity.p1.x, entity.p2.x)}
              precision={precision}
              onCommit={(x) => {
                const w = Math.abs(entity.p2.x - entity.p1.x);
                onChange({ ...entity, p1: { ...entity.p1, x }, p2: { ...entity.p2, x: x + w } });
              }}
            />
          </PropRow>
          <PropRow label="Origin Y">
            <NumInput
              value={Math.min(entity.p1.y, entity.p2.y)}
              precision={precision}
              onCommit={(y) => {
                const h = Math.abs(entity.p2.y - entity.p1.y);
                onChange({ ...entity, p1: { ...entity.p1, y }, p2: { ...entity.p2, y: y + h } });
              }}
            />
          </PropRow>
          <PropRow label="Width">
            <NumInput
              value={Math.abs(entity.p2.x - entity.p1.x)}
              precision={precision}
              onCommit={(w) => {
                const x0 = Math.min(entity.p1.x, entity.p2.x);
                onChange({ ...entity, p1: { ...entity.p1, x: x0 }, p2: { ...entity.p2, x: x0 + Math.max(0.1, w) } });
              }}
            />
          </PropRow>
          <PropRow label="Height">
            <NumInput
              value={Math.abs(entity.p2.y - entity.p1.y)}
              precision={precision}
              onCommit={(h) => {
                const y0 = Math.min(entity.p1.y, entity.p2.y);
                onChange({ ...entity, p1: { ...entity.p1, y: y0 }, p2: { ...entity.p2, y: y0 + Math.max(0.1, h) } });
              }}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'ellipse' && (
        <>
          <PropRow label="Major R">
            <NumInput
              value={entity.rx}
              precision={precision}
              onCommit={(rx) => onChange({ ...entity, rx: Math.max(0.1, rx) })}
            />
          </PropRow>
          <PropRow label="Minor R">
            <NumInput
              value={entity.ry}
              precision={precision}
              onCommit={(ry) => onChange({ ...entity, ry: Math.max(0.1, ry) })}
            />
          </PropRow>
          <PropRow label="Rotation">
            <NumInput
              value={radToDeg(entity.rotation)}
              precision={1}
              onCommit={(deg) => onChange({ ...entity, rotation: degToRad(deg) })}
            />
          </PropRow>
        </>
      )}

      {(entity.type === 'text' || entity.type === 'mtext') && (
        <>
          <PropRow label="Contents">
            <textarea
              rows={entity.type === 'mtext' ? 3 : 2}
              value={entity.text}
              onChange={(e) => onChange({ ...entity, text: e.target.value })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-1 text-white resize-y leading-snug"
            />
          </PropRow>
          <PropRow label="Align">
            <select
              value={entity.align}
              onChange={(e) =>
                onChange({ ...entity, align: e.target.value as 'left' | 'center' | 'right' })
              }
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
            >
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </PropRow>
          <PropRow label="Height">
            <NumInput
              value={entity.height}
              precision={1}
              onCommit={(h) => onChange({ ...entity, height: Math.max(1, h) })}
            />
          </PropRow>
          <PropRow label="Rotation">
            <NumInput
              value={entity.rotation}
              precision={1}
              onCommit={(rotation) => onChange({ ...entity, rotation })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'leader' && (
        <>
          <PropRow label="Callout">
            <textarea
              rows={2}
              value={entity.text}
              onChange={(e) => onChange({ ...entity, text: e.target.value })}
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-1 text-white resize-y leading-snug"
            />
          </PropRow>
          <PropRow label="Height">
            <NumInput
              value={entity.textHeight}
              precision={1}
              onCommit={(h) => onChange({ ...entity, textHeight: Math.max(1, h) })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'hatch' && (
        <>
          <PropRow label="Pattern">
            <select
              value={entity.pattern}
              onChange={(e) =>
                onChange({ ...entity, pattern: e.target.value as HatchPatternName })
              }
              className="w-full bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
            >
              {(['SOLID', 'ANSI31', 'ANSI32', 'GRID', 'CROSS', 'DOTS', 'BRICK'] as const).map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
                </option>
              ))}
            </select>
          </PropRow>
          <PropRow label="Scale">
            <NumInput
              value={entity.scale}
              precision={1}
              onCommit={(scale) => onChange({ ...entity, scale: Math.max(1, scale) })}
            />
          </PropRow>
          <PropRow label="Angle">
            <NumInput
              value={entity.angle}
              precision={1}
              onCommit={(angle) => onChange({ ...entity, angle })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'blockref' && (
        <>
          <PropRow label="Block">
            <span className="text-white font-medium">{entity.blockName}</span>
          </PropRow>
          <PropRow label="Pos X">
            <NumInput
              value={entity.position.x}
              precision={precision}
              onCommit={(x) => onChange({ ...entity, position: { ...entity.position, x } })}
            />
          </PropRow>
          <PropRow label="Pos Y">
            <NumInput
              value={entity.position.y}
              precision={precision}
              onCommit={(y) => onChange({ ...entity, position: { ...entity.position, y } })}
            />
          </PropRow>
          <PropRow label="Scale X">
            <NumInput
              value={entity.scaleX}
              precision={2}
              onCommit={(scaleX) => onChange({ ...entity, scaleX: scaleX || 1 })}
            />
          </PropRow>
          <PropRow label="Rotation">
            <NumInput
              value={entity.rotation}
              precision={1}
              onCommit={(rotation) => onChange({ ...entity, rotation })}
            />
          </PropRow>
        </>
      )}

      {entity.type === 'dimension' && (
        <>
          <PropRow label="Subtype">
            <span className="text-[#22d3ee] uppercase text-[11px]">{entity.subtype}</span>
          </PropRow>
          <PropRow label="Text Value">
            <div className="flex items-center gap-1">
              <input
                type="text"
                placeholder="Auto (leave blank)"
                value={entity.overrideText || ''}
                onChange={(e) => onChange({ ...entity, overrideText: e.target.value })}
                className="w-full min-w-0 bg-[#13161c] border border-[#343b48] rounded px-1.5 py-0.5 text-white"
              />
              {entity.overrideText && (
                <button
                  type="button"
                  onClick={() => onChange({ ...entity, overrideText: '' })}
                  title="Reset to automatic measured value"
                  className="px-1.5 py-0.5 rounded bg-[#2a313e] hover:bg-[#38bdf8] hover:text-[#0f172a] text-[10px] text-[#cbd5e1] shrink-0"
                >
                  Auto
                </button>
              )}
            </div>
          </PropRow>
        </>
      )}

      {entity.type === 'mline' && (
        <PropRow label="Wall Width">
          <NumInput
            value={entity.offset}
            precision={precision}
            onCommit={(offset) => onChange({ ...entity, offset: Math.max(1, offset) })}
          />
        </PropRow>
      )}

      {(summary.length !== undefined || summary.area !== undefined || summary.angleDeg !== undefined) && (
        <div className="pt-1.5 mt-1 border-t border-[#2f3643] space-y-1 text-[11px]">
          {summary.length !== undefined && (
            <div className="flex justify-between text-[#94a3b8]">
              <span>Length / Perim.</span>
              <span className="text-[#38bdf8] font-mono-cad tabular-nums">
                {summary.length.toFixed(precision)}
              </span>
            </div>
          )}
          {summary.area !== undefined && (
            <div className="flex justify-between text-[#94a3b8]">
              <span>Area</span>
              <span className="text-[#4ade80] font-mono-cad tabular-nums">
                {summary.area.toFixed(precision)}
              </span>
            </div>
          )}
          {summary.angleDeg !== undefined && (
            <div className="flex justify-between text-[#94a3b8]">
              <span>Angle</span>
              <span className="text-[#facc15] font-mono-cad tabular-nums">
                {summary.angleDeg.toFixed(1)}°
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
