import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildArrowheadPrimitives,
  getArrowStyleLabel,
  mapArrowStyleToDxfDimblk,
  mapDxfDimblkToArrowStyle,
  UNIVERSAL_ARROW_STYLES,
} from '../src/engine/arrowheads';
import {
  formatDimensionText,
  resolveEffectiveDimStyle,
} from '../src/engine/math';
import { computeLeaderLayout } from '../src/engine/leaderGeometry';
import { createBlankMetricDocument, DEFAULT_DIM_STYLES } from '../src/engine/templates';
import { exportToDxf, importFromDxf } from '../src/engine/dxf';
import { exportToSvg } from '../src/engine/svgExchange';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import type { DimensionArrowStyle, DimensionEntity, DimensionStyle, LeaderEntity } from '../src/engine/types';

function makeDim(overrides: Partial<DimensionEntity> = {}): DimensionEntity {
  return {
    id: overrides.id || 'dim_u1',
    type: 'dimension',
    subtype: 'linear',
    layerId: '0',
    color: 'BYLAYER',
    lineweight: -1,
    linetype: 'BYLAYER',
    transparency: 0,
    p1: { x: 0, y: 0 },
    p2: { x: 250, y: 0 },
    textPos: { x: 125, y: 120 },
    styleId: 'dim_iso25',
    ...overrides,
  };
}

function makeLeader(overrides: Partial<LeaderEntity> = {}): LeaderEntity {
  return {
    id: overrides.id || 'lead_u1',
    type: 'leader',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    points: [
      { x: 0, y: 0 },
      { x: 350, y: 350 },
      { x: 650, y: 350 },
    ],
    text: 'DATUM CALLOUT',
    textHeight: 150,
    isMulti: true,
    ...overrides,
  };
}

test('universal AutoCAD arrow library provides 19 standard DIMBLK symbols with valid geometry primitives', () => {
  assert.equal(UNIVERSAL_ARROW_STYLES.length, 19);

  for (const spec of UNIVERSAL_ARROW_STYLES) {
    assert.ok(spec.label.length > 0);
    assert.ok(getArrowStyleLabel(spec.id).length > 0);

    const prims = buildArrowheadPrimitives({ x: 0, y: 0 }, { x: 50, y: 0 }, 12, spec.id);
    if (spec.id === 'none') {
      assert.equal(prims.length, 0);
    } else {
      assert.ok(prims.length >= 1, `Expected primitives for ${spec.id}`);
    }

    // Roundtrip DXF DIMBLK mapping
    const dxfName = mapArrowStyleToDxfDimblk(spec.id);
    const back = mapDxfDimblkToArrowStyle(dxfName);
    assert.equal(back, spec.id, `Expected roundtrip match for ${spec.id} via "${dxfName}"`);
  }

  // Zero-size or degenerate tip returns empty safely
  assert.equal(buildArrowheadPrimitives({ x: 10, y: 10 }, { x: 10, y: 10 }, 12, 'closed').length, 0);
  assert.equal(buildArrowheadPrimitives({ x: 0, y: 0 }, { x: 10, y: 0 }, 0, 'closed').length, 0);
  // DIMTSZ > 0 in DXF forces Architectural Tick
  assert.equal(mapDxfDimblkToArrowStyle('', 2.5), 'tick');
});

test('resolveEffectiveDimStyle inherits new AutoCAD style fields and respects entity overrides', () => {
  const richStyle: DimensionStyle = {
    ...DEFAULT_DIM_STYLES[0],
    arrowStyle: 'datum_filled',
    arrowStyle2: 'box_blank',
    leaderArrowStyle: 'dot_blank',
    overallScale: 2.5,
    dimLineExtendBeyondTicks: 4.5,
    baselineSpacing: 450,
    fixedExtLineLength: true,
    fixedExtLineLen: 36,
    centerMarkMode: 'line',
    centerMarkSize: 12,
    zeroSuppressionLeading: true,
    zeroSuppressionTrailing: true,
    fitMode: 'both',
    textPrefix: 'REF ',
    textSuffix: ' mm',
    toleranceMode: 'symmetrical',
    toleranceUpper: 0.25,
    tolerancePrecision: 3,
    textColor: '#fef08a',
    dimLineColor: '#38bdf8',
    extLineColor: '#94a3b8',
  };

  const inherited = resolveEffectiveDimStyle(makeDim(), richStyle);
  assert.equal(inherited.arrowStyle, 'datum_filled');
  assert.equal(inherited.arrowStyle2, 'box_blank');
  assert.equal(inherited.leaderArrowStyle, 'dot_blank');
  assert.equal(inherited.overallScale, 2.5);
  assert.equal(inherited.dimLineExtendBeyondTicks, 4.5);
  assert.equal(inherited.baselineSpacing, 450);
  assert.equal(inherited.fixedExtLineLength, true);
  assert.equal(inherited.fixedExtLineLen, 36);
  assert.equal(inherited.centerMarkMode, 'line');
  assert.equal(inherited.centerMarkSize, 12);
  assert.equal(inherited.zeroSuppressionLeading, true);
  assert.equal(inherited.zeroSuppressionTrailing, true);
  assert.equal(inherited.fitMode, 'both');
  assert.equal(inherited.textPrefix, 'REF ');
  assert.equal(inherited.textSuffix, ' mm');
  assert.equal(inherited.toleranceMode, 'symmetrical');
  assert.equal(inherited.tolerancePrecision, 3);
  assert.equal(inherited.textColor, '#fef08a');
  assert.equal(inherited.dimLineColor, '#38bdf8');
  assert.equal(inherited.extLineColor, '#94a3b8');

  const overridden = resolveEffectiveDimStyle(
    makeDim({
      arrowStyle: 'open_30',
      arrowStyle2: 'right_angle',
      leaderArrowStyle: 'origin2',
      overallScale: 1.5,
      zeroSuppressionLeading: false,
      fitMode: 'always_inside',
    }),
    richStyle
  );
  assert.equal(overridden.arrowStyle, 'open_30');
  assert.equal(overridden.arrowStyle2, 'right_angle');
  assert.equal(overridden.leaderArrowStyle, 'origin2');
  assert.equal(overridden.overallScale, 1.5);
  assert.equal(overridden.zeroSuppressionLeading, false);
  assert.equal(overridden.zeroSuppressionTrailing, true);
  assert.equal(overridden.fitMode, 'always_inside');
});

test('formatDimensionText handles leading & trailing zero suppression, angular formats, and style tolerances', () => {
  const iso = DEFAULT_DIM_STYLES[0];
  const smallDim = makeDim({
    p1: { x: 0, y: 0 },
    p2: { x: 0.5, y: 0 },
    precision: 3,
    zeroSuppressionLeading: true,
    zeroSuppressionTrailing: true,
  });
  assert.equal(formatDimensionText(smallDim, iso, 'mm'), '.5');

  const integerLike = makeDim({
    p1: { x: 0, y: 0 },
    p2: { x: 42, y: 0 },
    precision: 3,
    zeroSuppressionLeading: false,
    zeroSuppressionTrailing: true,
  });
  assert.equal(formatDimensionText(integerLike, iso, 'mm'), '42');

  const degMin = makeDim({
    subtype: 'angular',
    p1: { x: 100, y: 0 },
    p2: { x: 0, y: 100 },
    p3: { x: 0, y: 0 },
    textPos: { x: 50, y: 50 },
    angularFormat: 'DegMinSec',
    angularPrecision: 2,
  });
  assert.equal(formatDimensionText(degMin, iso, 'mm'), '90°00\'00"');
});

test('computeLeaderLayout applies overallScale, blockScale, and extendLeaderToText', () => {
  const base = computeLeaderLayout(makeLeader({ landingGap: 50, overallScale: 1 }));
  const scaled = computeLeaderLayout(makeLeader({ landingGap: 50, overallScale: 2 }));

  assert.equal(scaled.effectiveTextHeight, base.effectiveTextHeight * 2);
  assert.equal(scaled.arrowSize, base.arrowSize * 2);
  assert.equal(scaled.landingGap, base.landingGap * 2);

  // extendLeaderToText produces underline/extension underlineSeg even on middle attachment
  const extLayout = computeLeaderLayout(
    makeLeader({ textAttachment: 'middle', extendLeaderToText: true })
  );
  assert.ok(extLayout.underlineSeg !== null);

  // blockScale enlarges tag radius
  const blkBase = computeLeaderLayout(
    makeLeader({ contentType: 'block', tagShape: 'circle', tagSize: 120, blockScale: 1, text: '1' })
  );
  const blkBig = computeLeaderLayout(
    makeLeader({ contentType: 'block', tagShape: 'circle', tagSize: 120, blockScale: 2, text: '1' })
  );
  assert.ok(blkBig.tagRx >= blkBase.tagRx * 1.8);
});

test('DXF roundtrip, SVG export, and PDF export preserve universal dimension & leader arrows and new fields', () => {
  const doc = createBlankMetricDocument('UniversalArrowsRoundtrip.cadmaster');
  const testArrows: DimensionArrowStyle[] = ['datum_filled', 'box_blank', 'origin2', 'open_30', 'integral'];

  doc.entities.push(
    makeDim({
      id: 'd_rt',
      arrowStyle: 'datum_filled',
      arrowStyle2: 'box_blank',
      leaderArrowStyle: 'origin2',
      overallScale: 1.5,
      zeroSuppressionTrailing: true,
    }),
    ...testArrows.map((arr, idx) =>
      makeLeader({
        id: `l_arr_${idx}`,
        arrowStyle: arr,
        overallScale: 1.25,
        extendLeaderToText: idx % 2 === 0,
        breakSize: 12,
        points: [
          { x: idx * 300, y: 0 },
          { x: idx * 300 + 180, y: 260 },
          { x: idx * 300 + 360, y: 260 },
        ],
      })
    )
  );

  const dxf = exportToDxf(doc, { acadVer: 'AC1027' });
  assert.ok(dxf.dxfText);
  const parsed = importFromDxf(dxf.dxfText, 'UniversalArrowsRoundtrip.dxf');
  assert.ok(parsed.document);

  const dims = parsed.document.entities.filter((e): e is DimensionEntity => e.type === 'dimension');
  assert.equal(dims.length, 1);
  assert.equal(dims[0].arrowStyle, 'datum_filled');
  assert.equal(dims[0].arrowStyle2, 'box_blank');
  assert.equal(dims[0].leaderArrowStyle, 'origin2');
  assert.equal(dims[0].overallScale, 1.5);
  assert.equal(dims[0].zeroSuppressionTrailing, true);

  const leaders = parsed.document.entities.filter((e): e is LeaderEntity => e.type === 'leader');
  assert.equal(leaders.length, testArrows.length);
  for (let i = 0; i < testArrows.length; i++) {
    assert.equal(leaders[i].arrowStyle, testArrows[i]);
    assert.equal(leaders[i].overallScale, 1.25);
    assert.equal(leaders[i].breakSize, 12);
    assert.equal(Boolean(leaders[i].extendLeaderToText), i % 2 === 0);
  }

  const svg = exportToSvg(doc).svgText;
  assert.ok(svg.includes('<polygon'));
  assert.ok(svg.includes('<circle'));
  assert.ok(svg.includes('<polyline'));

  const pdfBytes = generateVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  assert.ok(pdfBytes.byteLength > 250);
  assert.ok(new TextDecoder('latin1').decode(pdfBytes).startsWith('%PDF-'));
});

test('UI dialogs and inspector wire ArrowStylePicker and all 7 DimStyle tabs', () => {
  const dimModal = fs.readFileSync('src/components/CadModals.tsx', 'utf8');
  assert.ok(dimModal.includes('ArrowStylePicker'));
  assert.ok(dimModal.includes('Symbols & Arrows'));
  assert.ok(dimModal.includes('Primary Units'));
  assert.ok(dimModal.includes('Alternate Units'));
  assert.ok(dimModal.includes('Tolerances'));

  const leaderModal = fs.readFileSync('src/components/LeaderEditorModal.tsx', 'utf8');
  assert.ok(leaderModal.includes('ArrowStylePicker'));
  assert.ok(leaderModal.includes('overallScale'));
  assert.ok(leaderModal.includes('extendLeaderToText'));

  const sysModals = fs.readFileSync('src/components/CadSystemModals.tsx', 'utf8');
  assert.ok(sysModals.includes('ArrowStylePicker'));
  assert.ok(sysModals.includes('Leader Format'));
  assert.ok(sysModals.includes('Leader Structure'));

  const inspector = fs.readFileSync('src/components/RightPanels.tsx', 'utf8');
  assert.ok(inspector.includes('ArrowStylePicker'));
  assert.ok(inspector.includes('Arrow 2'));
  assert.ok(inspector.includes('Leader Arr'));
  assert.ok(inspector.includes('Zero Supp'));

  const app = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(app.includes('<ArrowStylePicker'));
  assert.ok(app.includes('baselineStep'));
});
