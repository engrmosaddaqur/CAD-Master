import React, { useMemo, useState } from 'react';
import {
  Box,
  Download,
  ExternalLink,
  Info,
  Link2,
  Replace,
  Search,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { UniversalWindow } from './UniversalWindow';
import { COMMAND_REGISTRY } from '../engine/commands';
import {
  collectDocumentHyperlinks,
  encloseTextEntities,
  exportAttributesToTsv,
  importAttributesFromTsv,
  listBlockOrXrefProperties,
  replaceBlockInDocument,
  replaceDocumentHyperlinks,
  type TextCaseMode,
  type TextEnclosureShape,
} from '../engine/expressTools';
import type { CadEntity, DrawingDocument } from '../engine/types';

export type ExpressModalId =
  | 'express_tcase'
  | 'express_tcircle'
  | 'express_blockreplace'
  | 'express_attinout'
  | 'express_xlist'
  | 'express_showurls'
  | 'express_aliasedit'
  | 'express_about';

export interface ExpressModalRouterProps {
  modal: ExpressModalId;
  doc: DrawingDocument;
  selectedIds: Set<string>;
  onUpdateDocument: (updater: (prev: DrawingDocument) => DrawingDocument, recordUndo?: boolean) => void;
  onApplyTextCase: (mode: TextCaseMode) => void;
  onSelectIds: (ids: Set<string>) => void;
  onZoomToEntity?: (ent: CadEntity) => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
  onClose: () => void;
}

export const ExpressModalRouter: React.FC<ExpressModalRouterProps> = ({
  modal,
  doc,
  selectedIds,
  onUpdateDocument,
  onApplyTextCase,
  onSelectIds,
  onZoomToEntity,
  onToast,
  onClose,
}) => {
  const [caseMode, setCaseMode] = useState<TextCaseMode>('upper');
  const [encloseShape, setEncloseShape] = useState<TextEnclosureShape>('rectangle');
  const [enclosePadding, setEnclosePadding] = useState(0.35);

  const blockNames = useMemo(() => Object.keys(doc.blocks).sort(), [doc.blocks]);
  const [srcBlock, setSrcBlock] = useState<string>(blockNames[0] || '');
  const [dstBlock, setDstBlock] = useState<string>(blockNames[1] || blockNames[0] || '');

  const [tsvText, setTsvText] = useState<string>(() => exportAttributesToTsv(doc, selectedIds).tsv);

  const [urlFind, setUrlFind] = useState('');
  const [urlReplace, setUrlReplace] = useState('');

  const [aliasSearch, setAliasSearch] = useState('');

  if (modal === 'express_tcase') {
    return (
      <UniversalWindow
        title="Change Text Case (TCASE)"
        subtitle={selectedIds.size > 0 ? `${selectedIds.size} selected object(s)` : 'Applies to all text objects if none selected'}
        icon={<Type size={15} className="text-[#38bdf8]" />}
        width="max-w-sm"
        onClose={onClose}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-[#232935] text-[#cbd5e1] text-[11px] hover:text-white">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyTextCase(caseMode);
                onClose();
              }}
              className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[11px] font-semibold hover:bg-[#7dd3fc]"
            >
              Apply Case
            </button>
          </div>
        }
      >
        <div className="space-y-1.5">
          {(
            [
              { id: 'upper', label: 'UPPERCASE', sample: 'GROUND FLOOR PLAN' },
              { id: 'lower', label: 'lowercase', sample: 'ground floor plan' },
              { id: 'sentence', label: 'Sentence case', sample: 'Ground floor plan' },
              { id: 'title', label: 'Title Case', sample: 'Ground Floor Plan' },
              { id: 'toggle', label: 'tOGGLE cASE', sample: 'gROUND fLOOR pLAN' },
            ] as Array<{ id: TextCaseMode; label: string; sample: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCaseMode(opt.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded border text-left transition-colors ${
                caseMode === opt.id
                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-white'
                  : 'bg-[#181c24] border-[#2e3543] text-[#cbd5e1] hover:bg-[#222834]'
              }`}
            >
              <span className="font-semibold text-[11.5px]">{opt.label}</span>
              <span className="font-mono-cad text-[10.5px] text-[#94a3b8]">{opt.sample}</span>
            </button>
          ))}
        </div>
      </UniversalWindow>
    );
  }

  if (modal === 'express_tcircle') {
    return (
      <UniversalWindow
        title="Enclose Text with Object (TCIRCLE)"
        subtitle={selectedIds.size > 0 ? `${selectedIds.size} selected object(s)` : 'Encloses all text if none selected'}
        icon={<Box size={15} className="text-[#38bdf8]" />}
        width="max-w-sm"
        onClose={onClose}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-[#232935] text-[#cbd5e1] text-[11px]">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                let created = 0;
                onUpdateDocument((prev) => {
                  const res = encloseTextEntities(prev, selectedIds, encloseShape, enclosePadding);
                  created = res.createdCount;
                  return res.doc;
                }, true);
                onToast(
                  created > 0
                    ? `TCIRCLE: Enclosed ${created} text object(s) with ${encloseShape}.`
                    : 'No text objects found to enclose.',
                  created > 0 ? 'success' : 'error'
                );
                onClose();
              }}
              className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[11px] font-semibold"
            >
              Enclose
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {(['rectangle', 'circle', 'slot'] as TextEnclosureShape[]).map((sh) => (
              <button
                key={sh}
                type="button"
                onClick={() => setEncloseShape(sh)}
                className={`px-2 py-2 rounded border text-[11px] font-semibold capitalize ${
                  encloseShape === sh
                    ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#181c24] border-[#2e3543] text-[#cbd5e1] hover:bg-[#222834]'
                }`}
              >
                {sh}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-[#94a3b8] shrink-0">Offset Ratio</span>
            <input
              type="range"
              min={0.1}
              max={1.2}
              step={0.05}
              value={enclosePadding}
              onChange={(e) => setEnclosePadding(Number(e.target.value))}
              className="flex-1 accent-[#38bdf8]"
            />
            <span className="font-mono-cad tabular-nums text-[#38bdf8] w-10 text-right">
              {enclosePadding.toFixed(2)}
            </span>
          </div>
        </div>
      </UniversalWindow>
    );
  }

  if (modal === 'express_blockreplace') {
    return (
      <UniversalWindow
        title="Replace Block with Another Block (BLOCKREPLACE)"
        subtitle="Swap every block reference matching the source block definition"
        icon={<Replace size={15} className="text-[#38bdf8]" />}
        width="max-w-md"
        onClose={onClose}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-[#232935] text-[#cbd5e1] text-[11px]">
              Cancel
            </button>
            <button
              type="button"
              disabled={!srcBlock || !dstBlock || srcBlock === dstBlock}
              onClick={() => {
                let count = 0;
                onUpdateDocument((prev) => {
                  const res = replaceBlockInDocument(prev, srcBlock, dstBlock);
                  count = res.replacedCount;
                  return res.doc;
                }, true);
                onToast(
                  count > 0
                    ? `BLOCKREPLACE: Replaced ${count} reference(s) of "${srcBlock}" with "${dstBlock}".`
                    : `No references of "${srcBlock}" found.`,
                  count > 0 ? 'success' : 'error'
                );
                onClose();
              }}
              className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[11px] font-semibold disabled:opacity-40"
            >
              Replace All
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {blockNames.length < 2 ? (
            <div className="text-[11px] text-[#94a3b8]">Create or insert at least two block definitions first.</div>
          ) : (
            <>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#94a3b8]">Block to Replace (Source)</span>
                <select
                  value={srcBlock}
                  onChange={(e) => setSrcBlock(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-[#141820] border border-[#323a49] text-white text-[11.5px]"
                >
                  {blockNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#94a3b8]">Replace With (Target)</span>
                <select
                  value={dstBlock}
                  onChange={(e) => setDstBlock(e.target.value)}
                  className="w-full px-2 py-1.5 rounded bg-[#141820] border border-[#323a49] text-white text-[11.5px]"
                >
                  {blockNames.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      </UniversalWindow>
    );
  }

  if (modal === 'express_attinout') {
    const downloadTsv = () => {
      const blob = new Blob([tsvText], { type: 'text/tab-separated-values;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.metadata.filename.replace(/\.[^.]+$/, '')}_attributes.txt`;
      a.click();
      URL.revokeObjectURL(url);
      onToast('ATTOUT: Exported block attributes TSV.', 'success');
    };
    return (
      <UniversalWindow
        title="Export / Import Block Attributes (ATTOUT / ATTIN)"
        subtitle="Edit tab-separated block attribute values directly or download TSV"
        icon={<Upload size={15} className="text-[#38bdf8]" />}
        width="max-w-2xl"
        initialHeight={440}
        onClose={onClose}
        footer={
          <div className="flex items-center justify-between w-full gap-2">
            <button
              type="button"
              onClick={downloadTsv}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#222b3a] border border-[#38bdf8]/40 text-[#7dd3fc] text-[11px]"
            >
              <Download size={12} />
              <span>Download TSV</span>
            </button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-[#232935] text-[#cbd5e1] text-[11px]">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  let count = 0;
                  onUpdateDocument((prev) => {
                    const res = importAttributesFromTsv(prev, tsvText);
                    count = res.updatedCount;
                    return res.doc;
                  }, true);
                  onToast(
                    count > 0
                      ? `ATTIN: Updated attributes on ${count} block reference(s).`
                      : 'No matching block handles found in TSV.',
                    count > 0 ? 'success' : 'error'
                  );
                }}
                className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[11px] font-semibold"
              >
                Import Updates (ATTIN)
              </button>
            </div>
          </div>
        }
      >
        <textarea
          value={tsvText}
          onChange={(e) => setTsvText(e.target.value)}
          spellCheck={false}
          className="w-full h-64 p-2 rounded bg-[#12161d] border border-[#2f3746] font-mono-cad text-[11px] text-[#e2e8f0] focus:outline-none focus:border-[#38bdf8]"
        />
      </UniversalWindow>
    );
  }

  if (modal === 'express_xlist') {
    const rows = listBlockOrXrefProperties(doc, selectedIds);
    return (
      <UniversalWindow
        title="List Xref / Block Properties (XLIST)"
        subtitle={`${rows.length} block reference(s)`}
        icon={<Box size={15} className="text-[#38bdf8]" />}
        width="max-w-2xl"
        initialHeight={420}
        onClose={onClose}
      >
        {rows.length === 0 ? (
          <div className="text-[11px] text-[#94a3b8]">No block references found in selection or drawing.</div>
        ) : (
          <div className="space-y-1.5 max-h-80 overflow-y-auto cad-scroll">
            {rows.map((r) => (
              <div key={r.id} className="px-2.5 py-2 rounded bg-[#181c24] border border-[#2d3544] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#38bdf8] text-[11.5px]">{r.blockName}</span>
                  <span className="font-mono-cad text-[10px] text-[#94a3b8]">
                    Layer: {r.layerName} · Scale: {r.scale} · Rot: {r.rotation.toFixed(1)}° · {r.nestedCount} nested
                  </span>
                </div>
                {r.attributes.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-[10.5px] text-[#cbd5e1] font-mono-cad">
                    {r.attributes.map((a) => (
                      <span key={a.tag} className="px-1.5 py-0.5 rounded bg-[#12161d] border border-[#2a3240]">
                        {a.tag}={a.value}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </UniversalWindow>
    );
  }

  if (modal === 'express_showurls') {
    const items = collectDocumentHyperlinks(doc);
    return (
      <UniversalWindow
        title="Web Tools — Show & Replace URLs (SHOWURLS / REPURLS)"
        subtitle={`${items.length} entity hyperlink(s) in drawing`}
        icon={<Link2 size={15} className="text-[#38bdf8]" />}
        width="max-w-2xl"
        initialHeight={450}
        onClose={onClose}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 p-2 rounded bg-[#161a22] border border-[#2e3543]">
            <input
              type="text"
              value={urlFind}
              onChange={(e) => setUrlFind(e.target.value)}
              placeholder="Find URL text..."
              className="flex-1 min-w-[140px] px-2 py-1 rounded bg-[#10141b] border border-[#323a49] text-[11px] text-white"
            />
            <input
              type="text"
              value={urlReplace}
              onChange={(e) => setUrlReplace(e.target.value)}
              placeholder="Replace with..."
              className="flex-1 min-w-[140px] px-2 py-1 rounded bg-[#10141b] border border-[#323a49] text-[11px] text-white"
            />
            <button
              type="button"
              disabled={!urlFind.trim()}
              onClick={() => {
                let count = 0;
                onUpdateDocument((prev) => {
                  const res = replaceDocumentHyperlinks(prev, urlFind, urlReplace);
                  count = res.replacedCount;
                  return res.doc;
                }, true);
                onToast(
                  count > 0
                    ? `REPURLS: Updated ${count} hyperlink(s).`
                    : 'No matching hyperlinks found.',
                  count > 0 ? 'success' : 'error'
                );
              }}
              className="px-2.5 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[11px] font-semibold disabled:opacity-40"
            >
              Replace All
            </button>
          </div>
          {items.length === 0 ? (
            <div className="text-[11px] text-[#94a3b8]">No entities currently have hyperlinks attached.</div>
          ) : (
            <div className="space-y-1 max-h-60 overflow-y-auto cad-scroll">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#181c24] border border-[#2d3544]"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#e2e8f0] truncate">{it.label}</div>
                    <div className="text-[10px] font-mono-cad text-[#38bdf8] truncate">{it.hyperlink}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const found = doc.entities.find((e) => e.id === it.id);
                      if (found) {
                        onSelectIds(new Set([found.id]));
                        onZoomToEntity?.(found);
                      }
                    }}
                    className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#232b38] hover:bg-[#38bdf8]/20 text-[10.5px] text-[#cbd5e1]"
                  >
                    <ExternalLink size={11} />
                    <span>Zoom</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </UniversalWindow>
    );
  }

  if (modal === 'express_aliasedit') {
    const q = aliasSearch.trim().toLowerCase();
    const filtered = COMMAND_REGISTRY.filter((c) => {
      if (!q) return c.aliases.length > 0;
      return (
        c.id.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        c.aliases.some((a) => a.toLowerCase().includes(q))
      );
    }).slice(0, 80);

    return (
      <UniversalWindow
        title="Command Alias Reference (ALIASEDIT)"
        subtitle={`${COMMAND_REGISTRY.length} commands indexed`}
        icon={<Search size={15} className="text-[#38bdf8]" />}
        width="max-w-2xl"
        initialHeight={480}
        onClose={onClose}
      >
        <div className="space-y-2.5">
          <input
            type="text"
            value={aliasSearch}
            onChange={(e) => setAliasSearch(e.target.value)}
            placeholder="Filter by command, alias, or label..."
            className="w-full px-2.5 py-1.5 rounded bg-[#12161d] border border-[#323a49] text-[11.5px] text-white"
          />
          <div className="max-h-80 overflow-y-auto cad-scroll divide-y divide-[#252c38] border border-[#2c3442] rounded">
            {filtered.map((cmd) => (
              <div key={cmd.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#181c24] text-[11px]">
                <div className="min-w-0">
                  <span className="font-mono-cad font-semibold text-[#38bdf8]">{cmd.id}</span>
                  <span className="text-[#cbd5e1] ml-2">{cmd.label}</span>
                </div>
                <span className="font-mono-cad text-[10px] text-[#fde68a] shrink-0">
                  {cmd.aliases.join(', ') || '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </UniversalWindow>
    );
  }

  return (
    <UniversalWindow
      title="About Express Tools"
      subtitle="CAD MASTER Productivity Utilities"
      icon={<Info size={15} className="text-[#38bdf8]" />}
      width="max-w-md"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded bg-[#38bdf8] text-[#0b1018] text-[11px] font-semibold"
          >
            Close
          </button>
        </div>
      }
    >
      <div className="space-y-2.5 text-[11.5px] text-[#cbd5e1]">
        <div className="flex items-center gap-2 text-white font-semibold">
          <Sparkles size={15} className="text-[#38bdf8]" />
          <span>Express Tools Suite</span>
        </div>
        <p className="text-[#94a3b8] leading-relaxed">
          Includes productivity utilities organized across Blocks, Text, Layout tools, Dimension,
          Selection tools, Modify, Draw, File tools, Web tools, and System Variable / Alias Tools.
        </p>
        <div className="grid grid-cols-2 gap-1.5 font-mono-cad text-[10.5px] text-[#7dd3fc] pt-1">
          <div>BURST · ATTOUT · ATTIN</div>
          <div>XLIST · BLOCKREPLACE</div>
          <div>TCASE · TCOUNT · TCIRCLE</div>
          <div>TXT2MTXT · TEXTMASK · TXTEXP</div>
          <div>VPSYNC · LAYOUTMERGE</div>
          <div>DIMREASSOC · DIMEX</div>
          <div>GETSEL · FASTSEL · OVERKILL</div>
          <div>SHOWURLS · REPURLS · ALIASEDIT</div>
        </div>
      </div>
    </UniversalWindow>
  );
};
