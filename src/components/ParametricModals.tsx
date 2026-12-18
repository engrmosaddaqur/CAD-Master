import React, { useMemo, useState } from 'react';
import { Check, Lock, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import type {
  CadEntity,
  DimensionalConstraint,
  DrawingDocument,
  DrawingParameter,
  GeometricConstraint,
} from '../engine/types';
import {
  applyParametersAndConstraintsToDoc,
  autoConstrainEntitiesInDoc,
  evaluateParameterExpression,
  buildParameterVariableMap,
  upsertDrawingParameter,
} from '../engine/parametricEngine';

interface ParametersModalProps {
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onUpdate: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

export const ParametersModal: React.FC<ParametersModalProps> = ({
  doc,
  selectedIds,
  onUpdate,
  onNotify,
  onClose,
}) => {
  const [newName, setNewName] = useState('');
  const [newExpr, setNewExpr] = useState('1000');
  const [newComment, setNewComment] = useState('');
  const [activeTab, setActiveTab] = useState<'params' | 'dimcons' | 'geomcons'>('params');

  const params = doc.drawingParameters || [];
  const dimCons = doc.dimensionalConstraints || [];
  const geomCons = doc.geometricConstraints || [];

  const varMap = useMemo(() => buildParameterVariableMap(params), [params]);

  const exprPreview = useMemo(() => {
    if (!newExpr.trim()) return null;
    return evaluateParameterExpression(newExpr, varMap);
  }, [newExpr, varMap]);

  const handleAddParam = () => {
    const cleanName = newName.trim().replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleanName || /^[0-9]/.test(cleanName)) {
      onNotify('Parameter name must start with a letter or underscore (e.g. TrackGauge).', 'error');
      return;
    }
    const check = evaluateParameterExpression(newExpr, varMap);
    if (!check.ok) {
      onNotify(`Expression error: ${check.error}`, 'error');
      return;
    }
    onUpdate(
      (prev) => {
        const res = upsertDrawingParameter(prev, cleanName, newExpr.trim(), newComment.trim());
        return res.ok ? res.doc : prev;
      },
      true
    );
    setNewName('');
    setNewExpr('1000');
    setNewComment('');
    onNotify(`Parameter "${cleanName}" = ${Number(check.value.toPrecision(6))} saved & applied.`, 'success');
  };

  const handleUpdateParamExpr = (p: DrawingParameter, expr: string) => {
    onUpdate((prev) => {
      const res = upsertDrawingParameter(prev, p.name, expr, p.comment || '');
      if (!res.ok && res.error) {
        onNotify(`Expression error: ${res.error}`, 'error');
      }
      return res.ok ? res.doc : prev;
    }, true);
  };

  const handleDeleteParam = (id: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        drawingParameters: (prev.drawingParameters || []).filter((p) => p.id !== id),
      }),
      true
    );
  };

  const handleUpdateDimConExpr = (dc: DimensionalConstraint, expr: string) => {
    const res = evaluateParameterExpression(expr, varMap);
    if (!res.ok) {
      onNotify(`Formula error: ${res.error}`, 'error');
      return;
    }
    onUpdate((prev) => {
      const nextDoc: DrawingDocument = {
        ...prev,
        dimensionalConstraints: (prev.dimensionalConstraints || []).map((c) =>
          c.id === dc.id ? { ...c, expression: expr, value: res.value } : c
        ),
      };
      return applyParametersAndConstraintsToDoc(nextDoc);
    }, true);
  };

  const handleDeleteDimCon = (id: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        dimensionalConstraints: (prev.dimensionalConstraints || []).filter((c) => c.id !== id),
      }),
      true
    );
  };

  const handleToggleGeomCon = (gc: GeometricConstraint) => {
    onUpdate((prev) => {
      const nextDoc: DrawingDocument = {
        ...prev,
        geometricConstraints: (prev.geometricConstraints || []).map((g) =>
          g.id === gc.id ? { ...g, active: !g.active } : g
        ),
      };
      return applyParametersAndConstraintsToDoc(nextDoc);
    }, true);
  };

  const handleDeleteGeomCon = (id: string) => {
    onUpdate(
      (prev) => ({
        ...prev,
        geometricConstraints: (prev.geometricConstraints || []).filter((g) => g.id !== id),
      }),
      true
    );
  };

  const handleSolveNow = () => {
    onUpdate((prev) => applyParametersAndConstraintsToDoc(prev), true);
    onNotify('Solved all active geometric & dimensional constraints.', 'success');
  };

  const handleAutoConstrain = () => {
    let added = 0;
    onUpdate((prev) => {
      const targetIds =
        selectedIds.size > 0
          ? Array.from(selectedIds)
          : prev.entities.filter((e) => !e.isMarkup).map((e) => e.id);
      const res = autoConstrainEntitiesInDoc(prev, targetIds);
      added = res.addedCount;
      return res.doc;
    }, true);
    onNotify(
      added > 0
        ? `Added ${added} geometric constraint(s) and solved geometry.`
        : 'Auto-constrain checked selected objects; no new orthogonal/concentric constraints inferred.',
      'success'
    );
  };

  const entitySummary = (ids: string[]) => {
    const ents: CadEntity[] = [];
    for (const id of ids) {
      const found = doc.entities.find((e) => e.id === id);
      if (found) ents.push(found);
    }
    if (ents.length === 0) return ids.join(', ');
    return ents.map((e) => e.type.toUpperCase()).join(' + ');
  };

  return (
    <UniversalWindow
      title="Parameters Manager (PARAMETERS)"
      subtitle="Define named variables, math formulas, dimensional locks & 2D geometric constraints"
      width="max-w-3xl"
      onClose={onClose}
      bodyClassName="p-3.5 text-xs space-y-3"
    >
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#252d3a]">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'params' as const, label: `User Variables (${params.length})` },
              { id: 'dimcons' as const, label: `Dimensional (${dimCons.length})` },
              { id: 'geomcons' as const, label: `Geometric (${geomCons.length})` },
            ]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'bg-[#38bdf8]/20 text-[#7dd3fc] border border-[#38bdf8]/60'
                  : 'bg-[#171c24] text-[#94a3b8] border border-[#2c3442] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleAutoConstrain}
            className="px-2.5 py-1 rounded bg-[#182230] hover:bg-[#223146] border border-[#334155] text-[#7dd3fc] flex items-center gap-1 whitespace-nowrap"
          >
            <Sparkles size={12} /> Auto-Constrain
          </button>
          <button
            type="button"
            onClick={handleSolveNow}
            className="px-2.5 py-1 rounded bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#0b1018] font-semibold flex items-center gap-1 whitespace-nowrap"
          >
            <RefreshCw size={12} /> Solve All
          </button>
        </div>
      </div>

      {/* Tab 1: User Variables */}
      {activeTab === 'params' && (
        <div className="space-y-3">
          <div className="grid grid-cols-[1.2fr_1.4fr_1.4fr_auto] gap-1.5 bg-[#12161d] border border-[#28313f] rounded p-2 items-center">
            <input
              type="text"
              placeholder="Name (e.g. Width)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="bg-[#0d1016] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-white"
            />
            <div className="relative">
              <input
                type="text"
                placeholder="Formula (e.g. 2400 or Span/2)"
                value={newExpr}
                onChange={(e) => setNewExpr(e.target.value)}
                className="w-full bg-[#0d1016] border border-[#333c4d] rounded px-2 py-1 font-mono-cad text-[#7dd3fc]"
              />
              {exprPreview && (
                <span
                  className={`block text-[10px] mt-0.5 tabular-nums ${
                    exprPreview.ok ? 'text-[#34d399]' : 'text-[#f87171]'
                  }`}
                >
                  {exprPreview.ok ? `= ${Number(exprPreview.value.toPrecision(6))}` : exprPreview.error}
                </span>
              )}
            </div>
            <input
              type="text"
              placeholder="Description (optional)"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="bg-[#0d1016] border border-[#333c4d] rounded px-2 py-1 text-[#cbd5e1]"
            />
            <button
              type="button"
              onClick={handleAddParam}
              className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0b1018] font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <Plus size={12} /> Add
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto cad-scroll border border-[#252d3a] rounded bg-[#0e1116]">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="bg-[#151a23] text-[#94a3b8] sticky top-0">
                <tr>
                  <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Variable Name</th>
                  <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Expression</th>
                  <th className="px-2.5 py-1.5 border-b border-[#252d3a] text-right">Value</th>
                  <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Comment</th>
                  <th className="px-2 py-1.5 border-b border-[#252d3a] w-8"></th>
                </tr>
              </thead>
              <tbody>
                {params.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-[#64748b]">
                      No user parameters defined yet. Add variables like TrackGauge = 1676 or BayWidth = 4500.
                    </td>
                  </tr>
                ) : (
                  params.map((p) => (
                    <tr key={p.id} className="border-b border-[#1d2430] hover:bg-[#151b24]">
                      <td className="px-2.5 py-1.5 font-mono-cad text-[#38bdf8] font-semibold">
                        {p.name}
                      </td>
                      <td className="px-2 py-1">
                        <input
                          type="text"
                          defaultValue={p.expression}
                          onBlur={(e) => {
                            if (e.target.value.trim() !== p.expression) {
                              handleUpdateParamExpr(p, e.target.value.trim());
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleUpdateParamExpr(p, (e.target as HTMLInputElement).value.trim());
                            }
                          }}
                          className="w-full bg-[#11151d] border border-[#2c3442] focus:border-[#38bdf8] rounded px-1.5 py-0.5 font-mono-cad text-white"
                        />
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono-cad tabular-nums text-[#34d399]">
                        {Number(p.value.toPrecision(6))}
                      </td>
                      <td className="px-2.5 py-1.5 text-[#94a3b8] truncate max-w-[160px]">
                        {p.comment || '—'}
                      </td>
                      <td className="px-1.5 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteParam(p.id)}
                          className="p-1 rounded text-[#fca5a5] hover:bg-[#3a1f28]"
                          title="Delete Parameter"
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Dimensional Constraints */}
      {activeTab === 'dimcons' && (
        <div className="max-h-72 overflow-y-auto cad-scroll border border-[#252d3a] rounded bg-[#0e1116]">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="bg-[#151a23] text-[#94a3b8] sticky top-0">
              <tr>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Constraint</th>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Type</th>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Formula / Value</th>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a] text-right">Solved</th>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Target</th>
                <th className="px-2 py-1.5 border-b border-[#252d3a] w-8"></th>
              </tr>
            </thead>
            <tbody>
              {dimCons.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-[#64748b]">
                    No dimensional constraints yet. Use Linear, Aligned, Radius, or Angular Constraint tools in the Parametric tab.
                  </td>
                </tr>
              ) : (
                dimCons.map((dc) => (
                  <tr key={dc.id} className="border-b border-[#1d2430] hover:bg-[#151b24]">
                    <td className="px-2.5 py-1.5 font-mono-cad text-[#38bdf8] font-semibold">
                      <Lock size={10} className="inline mr-1 text-[#fbbf24]" />
                      {dc.name}
                    </td>
                    <td className="px-2.5 py-1.5 uppercase text-[#cbd5e1]">{dc.type}</td>
                    <td className="px-2 py-1">
                      <input
                        type="text"
                        defaultValue={dc.expression}
                        onBlur={(e) => handleUpdateDimConExpr(dc, e.target.value.trim())}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleUpdateDimConExpr(dc, (e.target as HTMLInputElement).value.trim());
                          }
                        }}
                        className="w-full bg-[#11151d] border border-[#2c3442] focus:border-[#38bdf8] rounded px-1.5 py-0.5 font-mono-cad text-white"
                      />
                    </td>
                    <td className="px-2.5 py-1.5 text-right font-mono-cad tabular-nums text-[#34d399]">
                      {Number(dc.value.toPrecision(6))}
                    </td>
                    <td className="px-2.5 py-1.5 text-[#94a3b8] truncate max-w-[140px]">
                      {entitySummary(dc.entityIds)}
                    </td>
                    <td className="px-1.5 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteDimCon(dc.id)}
                        className="p-1 rounded text-[#fca5a5] hover:bg-[#3a1f28]"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Geometric Constraints */}
      {activeTab === 'geomcons' && (
        <div className="max-h-72 overflow-y-auto cad-scroll border border-[#252d3a] rounded bg-[#0e1116]">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="bg-[#151a23] text-[#94a3b8] sticky top-0">
              <tr>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Rule</th>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Entities</th>
                <th className="px-2.5 py-1.5 border-b border-[#252d3a]">Status</th>
                <th className="px-2 py-1.5 border-b border-[#252d3a] w-8"></th>
              </tr>
            </thead>
            <tbody>
              {geomCons.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-[#64748b]">
                    No geometric constraints applied. Click Auto-Constrain or pick Coincident/Parallel/Perpendicular/Tangent constraints.
                  </td>
                </tr>
              ) : (
                geomCons.map((gc) => (
                  <tr key={gc.id} className="border-b border-[#1d2430] hover:bg-[#151b24]">
                    <td className="px-2.5 py-1.5 font-mono-cad uppercase text-[#7dd3fc] font-semibold">
                      {gc.type}
                    </td>
                    <td className="px-2.5 py-1.5 text-[#cbd5e1]">{entitySummary(gc.entityIds)}</td>
                    <td className="px-2.5 py-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleGeomCon(gc)}
                        className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 ${
                          gc.active
                            ? 'bg-[#10b981]/20 text-[#34d399]'
                            : 'bg-[#334155]/40 text-[#94a3b8]'
                        }`}
                      >
                        <Check size={10} /> {gc.active ? 'Active' : 'Suppressed'}
                      </button>
                    </td>
                    <td className="px-1.5 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteGeomCon(gc.id)}
                        className="p-1 rounded text-[#fca5a5] hover:bg-[#3a1f28]"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded bg-[#2a313e] hover:bg-[#374152] text-white"
        >
          Close
        </button>
      </div>
    </UniversalWindow>
  );
};
