import test from 'node:test';
import assert from 'node:assert/strict';
import { createBlankMetricDocument, DEFAULT_MLEADER_STYLES } from '../src/engine/templates';
import { resolveCommandInput } from '../src/engine/commands';
import { distanceToEntity, updateEntityGrip } from '../src/engine/math';
import { exportToDxf, importFromDxf } from '../src/engine/dxf';
import { exportToSvg } from '../src/engine/svgExchange';
import { generateVectorPdf } from '../src/engine/pdfPrint';
import {
  addSmartBranchToLeader,
  alignLeaderEntities,
  applyLeaderAnglePresetToEntity,
  applyStyleToLeaderEntity,
  buildLeaderPointsFromPicks,
  collectLeaderEntities,
  computeLeaderLayout,
  findClosestLeaderArm,
  findClosestLeaderBranch,
  formatLeaderDisplayText,
  getLeaderArmIndexForGrip,
  leaderOptionsFromStyle,
  snapPointToAnglePreset,
} from '../src/engine/leaderGeometry';
import type { LeaderEntity } from '../src/engine/types';

function makeLeader(overrides: Partial<LeaderEntity> = {}): LeaderEntity {
  return {
    id: overrides.id || 'lead_1',
    type: 'leader',
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER',
    lineweight: -1,
    transparency: 0,
    points: [
      { x: 0, y: 0 },
      { x: 400, y: 400 },
      { x: 700, y: 400 },
    ],
    text: 'LINE ONE\nLINE TWO',
    textHeight: 150,
    isMulti: true,
    ...overrides,
  };
}

test('leader and multileader command aliases resolve unambiguously', () => {
  assert.equal(resolveCommandInput('LE')?.id, 'LEADER');
  assert.equal(resolveCommandInput('QLEADER')?.id, 'LEADER');
  assert.equal(resolveCommandInput('MLE')?.id, 'MLEADER');
  assert.equal(resolveCommandInput('MLD')?.id, 'MLEADER');
  assert.equal(resolveCommandInput('MLA')?.id, 'MLEADER_ALIGN');
  assert.equal(resolveCommandInput('MLEADERALIGN')?.id, 'MLEADER_ALIGN');
  assert.equal(resolveCommandInput('MLC')?.id, 'MLEADER_COLLECT');
  assert.equal(resolveCommandInput('MLEADERCOLLECT')?.id, 'MLEADER_COLLECT');
});

test('buildLeaderPointsFromPicks honors placement order and auto-dogleg left/right without doubling', () => {
  const rightPts = buildLeaderPointsFromPicks(
    [
      { x: 0, y: 0 },
      { x: 300, y: 200 },
    ],
    { placementOrder: 'head_first', hasDogleg: true, doglegLength: 250, textSide: 'auto' }
  );
  assert.equal(rightPts.length, 3);
  assert.deepEqual(rightPts[2], { x: 550, y: 200 });

  const leftPts = buildLeaderPointsFromPicks(
    [
      { x: 500, y: 0 },
      { x: 200, y: 250 },
    ],
    { placementOrder: 'head_first', hasDogleg: true, doglegLength: 200, textSide: 'auto' }
  );
  assert.equal(leftPts.length, 3);
  assert.deepEqual(leftPts[2], { x: 0, y: 250 });

  const landingFirst = buildLeaderPointsFromPicks(
    [
      { x: 400, y: 300 },
      { x: 100, y: 50 },
    ],
    { placementOrder: 'landing_first', hasDogleg: true, doglegLength: 150, textSide: 'auto' }
  );
  assert.deepEqual(landingFirst[0], { x: 100, y: 50 });
  assert.deepEqual(landingFirst[1], { x: 400, y: 300 });
  assert.deepEqual(landingFirst[2], { x: 550, y: 300 });

  // Already has a manual horizontal trailing segment -> should not double the dogleg
  const manualDogleg = buildLeaderPointsFromPicks(
    [
      { x: 0, y: 0 },
      { x: 200, y: 200 },
      { x: 450, y: 200 },
    ],
    { placementOrder: 'head_first', hasDogleg: true, doglegLength: 200, textSide: 'auto' }
  );
  assert.equal(manualDogleg.length, 3);
});

test('computeLeaderLayout places left and right text clear of the leader, supports attachments, wrapping, spline, and tag shapes', () => {
  const right = makeLeader({ landingGap: 60, frameStyle: 'rect' });
  const rLayout = computeLeaderLayout(right);
  assert.equal(rLayout.side, 'right');
  assert.equal(rLayout.textAlign, 'left');
  assert.ok(rLayout.frameBox && rLayout.frameBox.minX >= 700 + 60 - 1e-6);

  const left = makeLeader({
    points: [
      { x: 1000, y: 0 },
      { x: 700, y: 400 },
      { x: 400, y: 400 },
    ],
    landingGap: 60,
    frameStyle: 'rounded',
  });
  const lLayout = computeLeaderLayout(left);
  assert.equal(lLayout.side, 'left');
  assert.equal(lLayout.textAlign, 'right');
  assert.ok(lLayout.frameBox && lLayout.frameBox.maxX <= 400 - 60 + 1e-6);

  // Underline attachment creates an underline segment extending from landingPoint
  const ulTop = computeLeaderLayout(makeLeader({ textAttachment: 'underline_top' }));
  const ulBot = computeLeaderLayout(makeLeader({ textAttachment: 'underline_bottom' }));
  const topAtt = computeLeaderLayout(makeLeader({ textAttachment: 'top' }));
  const midAtt = computeLeaderLayout(makeLeader({ textAttachment: 'middle' }));
  const botAtt = computeLeaderLayout(makeLeader({ textAttachment: 'bottom' }));
  assert.ok(ulTop.underlineSeg !== null);
  assert.ok(ulBot.underlineSeg !== null);
  assert.ok(botAtt.lineYs[0] > midAtt.lineYs[0] && midAtt.lineYs[0] > topAtt.lineYs[0]);

  // Spline sampling yields smooth intermediate points while preserving trailing horizontal dogleg
  const splineLayout = computeLeaderLayout(makeLeader({ leaderType: 'spline' }));
  assert.ok(splineLayout.arms[0].strokePts.length > 6);

  // Word wrapping via textWidth
  const wrapped = computeLeaderLayout(
    makeLeader({ text: 'VERIFY ALL REINFORCEMENT COVER DIMENSIONS ON SITE', textWidth: 900, textHeight: 100 })
  );
  assert.ok(wrapped.lines.length >= 3);

  // Block tag bubble layout
  const tagLayout = computeLeaderLayout(
    makeLeader({ contentType: 'block', tagShape: 'hexagon', tagSize: 220, text: 'D1' })
  );
  assert.ok(tagLayout.tagCenter && tagLayout.tagCenter.x > 700);
  assert.equal(tagLayout.textAlign, 'center');

  // Leader with no line stays clickable via frameBox distance
  const textOnly = makeLeader({ leaderType: 'none', text: 'FLOATING CALLOUT' });
  const textOnlyLayout = computeLeaderLayout(textOnly);
  assert.ok(textOnlyLayout.frameBox);
  const midX = (textOnlyLayout.frameBox.minX + textOnlyLayout.frameBox.maxX) / 2;
  const midY = (textOnlyLayout.frameBox.minY + textOnlyLayout.frameBox.maxY) / 2;
  assert.equal(distanceToEntity({ x: midX, y: midY }, textOnly), 0);
});

test('addSmartBranchToLeader anchors near vs opposite side and findClosestLeaderBranch measures segment proximity', () => {
  const base = makeLeader({ text: 'BEAM B12\n300x600' });
  const withNear = addSmartBranchToLeader(base, { x: 50, y: 700 });
  assert.equal(withNear.branches?.length, 1);
  // Anchored to elbow point (400, 400)
  assert.deepEqual(withNear.branches![0][1], { x: 400, y: 400 });

  const withFar = addSmartBranchToLeader(withNear, { x: 2600, y: 150 });
  assert.equal(withFar.branches?.length, 2);
  // Opposite side branch includes a dogleg jog right of the text frame
  assert.equal(withFar.branches![1].length, 3);
  assert.ok(withFar.branches![1][1].x > 700);

  // Pick halfway along first branch segment (50,700) -> (400,400)
  const hitNear = findClosestLeaderBranch(withFar, { x: 225, y: 550 });
  assert.ok(hitNear);
  assert.equal(hitNear.branchIndex, 0);
  assert.ok(hitNear.distance < 1e-3);

  // Pick halfway along far branch segment
  const farTip = withFar.branches![1][0];
  const farMid = withFar.branches![1][1];
  const hitFar = findClosestLeaderBranch(withFar, {
    x: (farTip.x + farMid.x) / 2,
    y: (farTip.y + farMid.y) / 2,
  });
  assert.ok(hitFar);
  assert.equal(hitFar.branchIndex, 1);
  assert.ok(hitFar.distance < 1e-3);
});

test('alignLeaderEntities and collectLeaderEntities transform leaders while preserving arrow tips', () => {
  const l1 = makeLeader({
    id: 'l1',
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 500 },
      { x: 400, y: 500 },
    ],
    text: 'NOTE A',
  });
  const l2 = makeLeader({
    id: 'l2',
    points: [
      { x: 100, y: -200 },
      { x: 500, y: 100 },
      { x: 750, y: 100 },
    ],
    text: 'NOTE B',
  });

  const alignedV = alignLeaderEntities([l1, l2], { x: 900, y: 800 }, 'vertical', 300);
  assert.deepEqual(alignedV[0].points[0], { x: 0, y: 0 });
  assert.deepEqual(alignedV[1].points[0], { x: 100, y: -200 });
  assert.equal(alignedV[0].points[2].x, 900);
  assert.equal(alignedV[1].points[2].x, 900);
  assert.equal(alignedV[0].points[2].y, 800);
  assert.equal(alignedV[1].points[2].y, 500);

  const alignedH = alignLeaderEntities([l1, l2], { x: 300, y: 650 }, 'horizontal', 0);
  assert.equal(alignedH[0].points[2].y, 650);
  assert.equal(alignedH[1].points[2].y, 650);

  const collected = collectLeaderEntities([l1, l2], { x: 1000, y: 400 }, 'comma');
  assert.ok(collected);
  assert.equal(collected.merged.text, 'NOTE A, NOTE B');
  assert.equal(collected.merged.isMulti, true);
  assert.deepEqual(collected.removedIds, ['l2']);
  assert.equal(collected.merged.branches?.length, 1);
  assert.deepEqual(collected.merged.branches![0][0], { x: 100, y: -200 });
});

test('updateEntityGrip shifts attached secondary branch tail when moving primary elbow grip', () => {
  const base = makeLeader({
    branches: [
      [
        { x: -100, y: 600 },
        { x: 400, y: 400 },
      ],
    ],
  });
  const moved = updateEntityGrip(base, 1, { x: 520, y: 480 }) as LeaderEntity;
  assert.deepEqual(moved.points[1], { x: 520, y: 480 });
  assert.deepEqual(moved.branches![0][0], { x: -100, y: 600 });
  assert.deepEqual(moved.branches![0][1], { x: 520, y: 480 });
});

test('DXF round-trip, SVG export, and vector PDF export support styled spline multileaders and tag bubbles', () => {
  const doc = createBlankMetricDocument('LeaderExportTest.cadmaster');
  const splineStyle = DEFAULT_MLEADER_STYLES.find((s) => s.id === 'ml_spline_note');
  assert.ok(splineStyle);
  const baseOpts = leaderOptionsFromStyle(splineStyle, 180, true);
  assert.equal(baseOpts.leaderType, 'spline');

  const styledLeader = applyStyleToLeaderEntity(
    makeLeader({
      id: 'lead_rt',
      text: 'Ø16 REBAR @ 150 C/C\nTYP. TOP & BOT.',
      leaderType: 'spline',
      arrowStyle: 'open',
      frameStyle: 'rounded',
      boxed: true,
      backgroundMask: true,
      textAttachment: 'underline_bottom',
      branches: [
        [
          { x: -150, y: 250 },
          { x: 400, y: 400 },
        ],
      ],
    }),
    splineStyle
  );
  styledLeader.frameStyle = 'rounded';
  styledLeader.boxed = true;
  styledLeader.backgroundMask = true;
  styledLeader.arrowStyle = 'open';
  styledLeader.textAttachment = 'underline_bottom';

  const bubbleLeader = makeLeader({
    id: 'lead_tag',
    points: [
      { x: 1200, y: 0 },
      { x: 1500, y: 350 },
      { x: 1750, y: 350 },
    ],
    contentType: 'block',
    tagShape: 'circle',
    tagSize: 200,
    text: 'A1',
  });

  doc.entities.push(styledLeader, bubbleLeader);

  // DXF round-trip
  const exported = exportToDxf(doc, { acadVer: 'AC1027' });
  assert.ok(exported.dxfText);
  const imported = importFromDxf(exported.dxfText, 'LeaderExportTest.dxf');
  assert.ok(imported.document);
  const importedLeaders = imported.document.entities.filter((e): e is LeaderEntity => e.type === 'leader');
  const strayMtext = imported.document.entities.filter((e) => e.type === 'mtext');
  assert.equal(importedLeaders.length, 2);
  assert.equal(strayMtext.length, 0);

  const rt = importedLeaders.find((l) => l.text.includes('REBAR'));
  assert.ok(rt);
  assert.equal(rt.text, 'Ø16 REBAR @ 150 C/C\nTYP. TOP & BOT.');
  assert.equal(rt.leaderType, 'spline');
  assert.equal(rt.arrowStyle, 'open');
  assert.equal(rt.frameStyle, 'rounded');
  assert.equal(rt.backgroundMask, true);
  assert.equal(rt.textAttachment, 'underline_bottom');
  assert.equal(rt.branches?.length, 1);

  const rtTag = importedLeaders.find((l) => l.text === 'A1');
  assert.ok(rtTag);
  assert.equal(rtTag.contentType, 'block');
  assert.equal(rtTag.tagShape, 'circle');

  // SVG export
  const { svgText: svg } = exportToSvg(doc);
  assert.ok(svg.includes('<polyline'));
  assert.ok(svg.includes('<rect'));
  assert.ok(svg.includes('<polygon'));
  assert.ok(svg.includes('REBAR'));
  assert.ok(svg.includes('A1'));

  // Vector PDF export
  const pdfBytes = generateVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  assert.ok(pdfBytes.byteLength > 200);
  const pdfAscii = new TextDecoder('latin1').decode(pdfBytes);
  assert.ok(pdfAscii.startsWith('%PDF-'));
  assert.ok(pdfAscii.includes('REBAR'));
});

test('leader prefix/suffix, dynamic field tokens, formatting, text rotation, and angle presets behave accurately', () => {
  const doc = createBlankMetricDocument('LeaderFmtTest.cadmaster');
  doc.activeLayerId = 'A-WALL';
  doc.settings.annoScale = '1:50';

  const base = makeLeader({
    layerId: 'A-WALL',
    text: 'LINE A\nLINE B',
    textPrefix: '[%LAYER%] ',
    textSuffix: ' (%SCALE% · %BRANCHES%x)',
    prefixSuffixMode: 'callout',
    fontBold: true,
    fontItalic: true,
    fontUnderline: true,
    fontStrikethrough: true,
    textRotation: 45,
    leaderAnglePreset: 45,
    branches: [
      [
        { x: -100, y: 200 },
        { x: 400, y: 400 },
      ],
    ],
  });

  const calloutFormatted = formatLeaderDisplayText(base, doc);
  assert.equal(calloutFormatted, '[A-WALL] LINE A\nLINE B (1:50 · 2x)');

  const perLineFormatted = formatLeaderDisplayText(
    { ...base, textPrefix: '• ', textSuffix: ' (TYP)', prefixSuffixMode: 'each_line' },
    doc
  );
  assert.equal(perLineFormatted, '• LINE A (TYP)\n• LINE B (TYP)');

  const rot0 = computeLeaderLayout({ ...base, textRotation: 0 });
  const rot45 = computeLeaderLayout(base);
  assert.equal(rot45.fontBold, true);
  assert.equal(rot45.fontItalic, true);
  assert.equal(rot45.fontUnderline, true);
  assert.equal(rot45.fontStrikethrough, true);
  assert.equal(rot45.textRotation, 45);
  assert.ok(rot45.frameBox && rot0.frameBox);
  assert.ok(
    rot45.bbox.maxY - rot45.bbox.minY > rot0.bbox.maxY - rot0.bbox.minY,
    '45 deg rotation should expand vertical bounding height'
  );

  // Snap & re-angle arm while fixing tip point
  const snapped = snapPointToAnglePreset({ x: 0, y: 0 }, { x: 350, y: 500 }, 45);
  const dx = snapped.x;
  const dy = snapped.y;
  assert.ok(Math.abs(Math.atan2(dy, dx) * (180 / Math.PI) - 45) < 1e-4);

  const reangled = applyLeaderAnglePresetToEntity(base, 60);
  assert.deepEqual(reangled.points[0], base.points[0]);
  const armDx = reangled.points[1].x - reangled.points[0].x;
  const armDy = reangled.points[1].y - reangled.points[0].y;
  assert.ok(Math.abs(Math.atan2(armDy, armDx) * (180 / Math.PI) - 60) < 1e-4);
  assert.deepEqual(reangled.branches![0][1], reangled.points[1]);

  // Arm hover detection & grip mapping
  const primaryHit = findClosestLeaderArm(base, { x: 200, y: 200 });
  assert.ok(primaryHit && primaryHit.armIndex === 0 && primaryHit.distance < 1e-3);
  const secondaryHit = findClosestLeaderArm(base, { x: 150, y: 300 });
  assert.ok(secondaryHit && secondaryHit.armIndex === 1 && secondaryHit.distance < 1e-3);
  assert.equal(getLeaderArmIndexForGrip(base, 0), 0);
  assert.equal(getLeaderArmIndexForGrip(base, base.points.length), 1);

  // Round-trip DXF / SVG / PDF with formatting + angle preset
  doc.entities.push(base);
  const dxf = exportToDxf(doc, { acadVer: 'AC1027' });
  assert.ok(dxf.dxfText);
  const parsed = importFromDxf(dxf.dxfText, 'Fmt.dxf');
  const rt = parsed.document?.entities.find((e): e is LeaderEntity => e.type === 'leader');
  assert.ok(rt);
  assert.equal(rt.fontBold, true);
  assert.equal(rt.fontItalic, true);
  assert.equal(rt.fontUnderline, true);
  assert.equal(rt.fontStrikethrough, true);
  assert.equal(rt.textRotation, 45);
  assert.equal(rt.leaderAnglePreset, 45);
  assert.equal(rt.textPrefix, '[%LAYER%] ');
  assert.equal(rt.textSuffix, ' (%SCALE% · %BRANCHES%x)');
  assert.equal(rt.prefixSuffixMode, 'callout');

  const svg = exportToSvg(doc).svgText;
  assert.ok(svg.includes('font-weight="700"'));
  assert.ok(svg.includes('font-style="italic"'));
  assert.ok(svg.includes('underline line-through'));
  assert.ok(svg.includes('rotate('));

  const pdfBytes = generateVectorPdf(doc, {
    paperSize: 'A3',
    orientation: 'landscape',
    plotArea: 'extents',
    scaleMode: 'fit',
    customScale: 0.02,
    colorMode: 'color',
    useLineweights: true,
  });
  assert.ok(pdfBytes.byteLength > 200);
});

