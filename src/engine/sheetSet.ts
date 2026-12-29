import type { DrawingDocument, LayoutTab, Point2D, TableEntity } from './types';

export interface SheetIndexOptions {
  position?: Point2D;
  layerId?: string;
  includeModel?: boolean;
  scale?: number;
}

const SHEET_OF_TOTAL_RE = /^sheet\s+\d+\s+of\s+\d+$/i;

/**
 * Refreshes auto-generated "Sheet i of N" labels inside paper-space title blocks
 * while preserving explicit architectural/engineering scales (e.g. "1:100").
 */
export function refreshSheetTitleBlockLabels(
  layouts: readonly LayoutTab[],
  options?: { updateDrawingNo?: boolean }
): LayoutTab[] {
  const paperCount = layouts.filter((l) => !l.isModel).length;
  if (paperCount === 0) return [...layouts];
  let seq = 0;
  return layouts.map((lay) => {
    if (lay.isModel) return lay;
    seq += 1;
    const prevLabel = lay.titleBlock?.scaleLabel?.trim() || '';
    const shouldUpdateScale = prevLabel === '' || SHEET_OF_TOTAL_RE.test(prevLabel);
    const nextScaleLabel = shouldUpdateScale ? `Sheet ${seq} of ${paperCount}` : lay.titleBlock.scaleLabel;
    const nextDrawingNo = options?.updateDrawingNo
      ? `A-${String(100 + seq)}`
      : lay.titleBlock?.drawingNo || '';
    return {
      ...lay,
      titleBlock: {
        ...lay.titleBlock,
        drawingNo: nextDrawingNo,
        scaleLabel: nextScaleLabel,
      },
    };
  });
}

export function isSheetIndexTable(table: TableEntity): boolean {
  if (table.id.startsWith('sheet_idx_')) return true;
  const titleCell = table.cells?.[0]?.[0]?.trim().toUpperCase() || '';
  return titleCell === 'SHEET INDEX';
}

/**
 * Generates an AutoCAD-style native TableEntity summarizing every layout sheet
 * in the current DrawingDocument (Sheet No., Layout Name, Paper, Scale, Rev).
 */
export function buildSheetIndexTableEntity(
  doc: DrawingDocument,
  options?: SheetIndexOptions
): TableEntity {
  const layouts = doc.layouts.filter((l) => (options?.includeModel ? true : !l.isModel));
  const effectiveLayouts = layouts.length > 0 ? layouts : doc.layouts;
  const s = Math.max(0.25, options?.scale ?? 1);

  const headerRow = ['Sheet No.', 'Layout Name', 'Paper', 'Scale', 'Rev'];
  const dataRows = effectiveLayouts.map((lay, idx) => {
    const tb = lay.titleBlock;
    const sheetNo = tb?.drawingNo?.trim() || (lay.isModel ? 'MODEL' : `A-${101 + idx}`);
    const paper = lay.isModel ? 'Model' : `${lay.paperSize} ${lay.orientation[0].toUpperCase()}`;
    const scaleLabel = tb?.scaleLabel?.trim() || (lay.isModel ? '1:1' : 'Fit');
    const rev = tb?.revision?.trim() || '0';
    return [sheetNo, lay.name || `Sheet ${idx + 1}`, paper, scaleLabel, rev];
  });

  const cells: string[][] = [
    ['SHEET INDEX', '', '', '', ''],
    headerRow,
    ...dataRows,
  ];

  const rowHeights = [10 * s, 8 * s, ...dataRows.map(() => 7 * s)];
  const colWidths = [28 * s, 58 * s, 28 * s, 28 * s, 18 * s];

  return {
    id: `sheet_idx_${Date.now().toString(36)}`,
    type: 'table',
    layerId: options?.layerId || doc.activeLayerId || '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    position: options?.position ?? { x: 0, y: 0 },
    rows: cells.length,
    cols: 5,
    rowHeights,
    colWidths,
    cells,
    textHeight: 3 * s,
    titleRow: true,
    headerRow: true,
    headerFillColor: '#1e293b',
    mergedRanges: [{ r1: 0, c1: 0, r2: 0, c2: 4 }],
    cellAlignments: {
      '0:0': 'center',
      '1:0': 'center',
      '1:1': 'left',
      '1:2': 'center',
      '1:3': 'center',
      '1:4': 'center',
    },
  };
}

/**
 * Finds all existing Sheet Index tables in Model space and every Paper layout,
 * refreshing their rows in place while preserving position, layer, style, and scale.
 */
export function syncSheetIndexTables(doc: DrawingDocument): {
  doc: DrawingDocument;
  updatedTables: number;
} {
  let updatedTables = 0;

  const refreshTable = (table: TableEntity): TableEntity => {
    const inferredScale = Math.max(0.25, (table.textHeight || 3) / 3);
    const rebuilt = buildSheetIndexTableEntity(doc, {
      position: table.position,
      layerId: table.layerId,
      scale: inferredScale,
    });
    updatedTables += 1;
    return {
      ...rebuilt,
      id: table.id,
      layerId: table.layerId,
      color: table.color,
      linetype: table.linetype,
      lineweight: table.lineweight,
      transparency: table.transparency,
      position: table.position,
      headerFillColor: table.headerFillColor || rebuilt.headerFillColor,
    };
  };

  const nextEntities = doc.entities.map((ent) =>
    ent.type === 'table' && isSheetIndexTable(ent) ? refreshTable(ent) : ent
  );

  const nextLayouts = doc.layouts.map((lay) => {
    if (!lay.paperEntities || lay.paperEntities.length === 0) return lay;
    let changed = false;
    const nextPaper = lay.paperEntities.map((ent) => {
      if (ent.type === 'table' && isSheetIndexTable(ent)) {
        changed = true;
        return refreshTable(ent);
      }
      return ent;
    });
    return changed ? { ...lay, paperEntities: nextPaper } : lay;
  });

  if (updatedTables === 0) {
    return { doc, updatedTables: 0 };
  }
  return {
    doc: { ...doc, entities: nextEntities, layouts: nextLayouts },
    updatedTables,
  };
}

const SHEET_FIELD_TOKEN_RE = /%(SheetName|SheetNo|SheetScale|SheetRev|SheetIndex|SheetCount|Date|ProjectTitle)%/gi;

/**
 * Evaluates sheet field tokens (%SheetName%, %SheetNo%, %SheetScale%, %SheetRev%,
 * %SheetIndex%, %SheetCount%, %Date%, %ProjectTitle%) inside paper-space TEXT/MTEXT entities.
 */
export function evaluatePaperSheetFields(doc: DrawingDocument): {
  doc: DrawingDocument;
  updatedTexts: number;
} {
  const paperLayouts = doc.layouts.filter((l) => !l.isModel);
  const paperCount = paperLayouts.length;
  let updatedTexts = 0;
  let seq = 0;

  const nextLayouts = doc.layouts.map((lay) => {
    if (lay.isModel) return lay;
    seq += 1;
    if (!lay.paperEntities || lay.paperEntities.length === 0) return lay;
    const tb = lay.titleBlock;
    const values: Record<string, string> = {
      sheetname: lay.name || `Sheet ${seq}`,
      sheetno: tb?.drawingNo?.trim() || `A-${100 + seq}`,
      sheetscale: tb?.scaleLabel?.trim() || 'Fit',
      sheetrev: tb?.revision?.trim() || '0',
      sheetindex: String(seq),
      sheetcount: String(paperCount),
      date: tb?.date?.trim() || new Date().toISOString().slice(0, 10),
      projecttitle: tb?.projectTitle?.trim() || doc.metadata.title || 'CAD Project',
    };

    let changed = false;
    const nextPaper = lay.paperEntities.map((ent) => {
      if ((ent.type !== 'text' && ent.type !== 'mtext') || !SHEET_FIELD_TOKEN_RE.test(ent.text)) {
        SHEET_FIELD_TOKEN_RE.lastIndex = 0;
        return ent;
      }
      SHEET_FIELD_TOKEN_RE.lastIndex = 0;
      const nextText = ent.text.replace(SHEET_FIELD_TOKEN_RE, (_m, key: string) => {
        return values[key.toLowerCase()] ?? _m;
      });
      if (nextText !== ent.text) {
        changed = true;
        updatedTexts += 1;
        return { ...ent, text: nextText };
      }
      return ent;
    });

    return changed ? { ...lay, paperEntities: nextPaper } : lay;
  });

  if (updatedTexts === 0) return { doc, updatedTexts: 0 };
  return { doc: { ...doc, layouts: nextLayouts }, updatedTexts };
}

