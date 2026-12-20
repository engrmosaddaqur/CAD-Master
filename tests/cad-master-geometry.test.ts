import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAlignment,
  computeCantOrSuperelevation,
  computeProfile,
  evalProfileAtStation,
  resolveDisplayStation,
  validateCant,
  validateCorridorProjectModel,
  type CorridorProjectModel,
  type HorizontalAlignment,
  type VerticalProfile,
} from '../src/engine/cad-master-geometry';

test('computeAlignment calculates circular + clothoid spiral geometry and catches curve overlap', () => {
  const al: HorizontalAlignment = {
    id: 'aln_rail_01',
    name: 'Mainline Track CL',
    mode: 'railway',
    crsCode: 'EPSG:32646',
    startStation: 10000,
    startPoint: { x: 0, y: 0 },
    initialAzimuthDeg: 0,
    pis: [
      {
        id: 'pi_1',
        station: 10300,
        point: { x: 0, y: 300 },
        radiusM: 200,
        spiral: { entryLengthM: 60, exitLengthM: 60, spiralType: 'clothoid' },
      },
      {
        id: 'pi_2',
        station: 10450,
        point: { x: 150, y: 300 },
        radiusM: 180,
        spiral: { entryLengthM: 60, exitLengthM: 60, spiralType: 'clothoid' },
      },
      {
        id: 'pi_end',
        station: 10750,
        point: { x: 150, y: 600 },
        radiusM: 0,
      },
    ],
  };

  const res = computeAlignment(al);
  const pi1 = res.alignment.pis[0];
  assert.ok(pi1.deflectionAngleDeg! > 80 && pi1.deflectionAngleDeg! < 100);
  assert.ok(pi1.tangentLengthM! > 150);
  assert.ok(pi1.curveLengthM! > 250);
  assert.ok(pi1.spiralParameterA! > 100); // sqrt(60 * 200) ~ 109.54
  assert.ok(res.issues.some((i) => i.code === 'CURVE_OVERLAP'), 'Should warn on overlapping curves');
});

test('computeProfile and evalProfileAtStation compute grades, K-value, crest/sag extrema, and PVI overlap', () => {
  const prof: VerticalProfile = {
    id: 'prof_fg_01',
    alignmentId: 'aln_rail_01',
    name: 'Design Rail Top',
    kind: 'DESIGN_PROFILE',
    pvis: [
      { id: 'pvi_1', station: 10000, elevationM: 10.0, curveType: 'NONE', curveLengthM: 0 },
      { id: 'pvi_2', station: 10500, elevationM: 15.0, curveType: 'PARABOLIC_SYMMETRIC', curveLengthM: 200 }, // +1%
      { id: 'pvi_3', station: 11000, elevationM: 10.0, curveType: 'NONE', curveLengthM: 0 }, // -1%
    ],
  };
  const { profile, issues } = computeProfile(prof, 0.5);
  const p2 = profile.pvis[1];
  assert.ok(Math.abs(p2.gradeInPct! - 1.0) < 1e-6);
  assert.ok(Math.abs(p2.gradeOutPct! - -1.0) < 1e-6);
  assert.ok(Math.abs(p2.algebraicDiffPct! - 2.0) < 1e-6);
  assert.ok(Math.abs(p2.kValueMPerPct! - 100) < 1e-6);
  assert.ok(Math.abs(p2.highOrLowStation! - 10500) < 1e-4);
  assert.ok(p2.highOrLowElevationM! < 15.0 && p2.highOrLowElevationM! > 14.0);
  assert.ok(issues.some((i) => i.code === 'GRADE_EXCEEDED'));

  // Exact symmetric crest elevation at PVI = 15 - (A/100)*L/8 = 15 - 0.02*200/8 = 14.5
  assert.ok(Math.abs(evalProfileAtStation(prof, 10500) - 14.5) < 1e-5);

  // Overlapping PVI curves warning
  const overlapProf: VerticalProfile = {
    ...prof,
    pvis: [
      { id: 'a', station: 0, elevationM: 10, curveType: 'NONE', curveLengthM: 0 },
      { id: 'b', station: 100, elevationM: 12, curveType: 'PARABOLIC_SYMMETRIC', curveLengthM: 120 },
      { id: 'c', station: 180, elevationM: 11, curveType: 'PARABOLIC_SYMMETRIC', curveLengthM: 120 },
      { id: 'd', station: 300, elevationM: 14, curveType: 'NONE', curveLengthM: 0 },
    ],
  };
  assert.ok(computeProfile(overlapProf).issues.some((i) => i.code === 'PVI_SPACING_OVERLAP'));
});

test('Railway Cant vs Highway Superelevation calculations and non-blocking validation work accurately', () => {
  const railAln: HorizontalAlignment = {
    id: 'rail_1',
    name: 'BR BG Line',
    mode: 'railway',
    startStation: 10000,
    startPoint: { x: 0, y: 0 },
    initialAzimuthDeg: 0,
    pis: [
      { id: 'pi_r', station: 10500, point: { x: 0, y: 500 }, radiusM: 1600, spiral: { entryLengthM: 120, exitLengthM: 120, spiralType: 'clothoid' } },
      { id: 'pi_r_end', station: 11000, point: { x: 300, y: 900 }, radiusM: 0 },
    ],
  };
  const railStd = {
    gaugeMm: 1676,
    designSpeedKmh: 120,
    maxCantMm: 165,
    maxCantDeficiencyMm: 100,
    maxGradientPercent: 0.5,
  };
  const railRecs = computeCantOrSuperelevation(railAln, { railway: railStd });
  assert.equal(railRecs.length, 1);
  // Ce = 1676 * 120^2 / (127 * 1600) ≈ 118.78 mm
  assert.ok(railRecs[0].equilibriumCantMm! > 110 && railRecs[0].equilibriumCantMm! < 125);
  assert.equal(railRecs[0].compliant, true);

  // Exceed deficiency warning without throwing
  const badIssues = validateCant({ ...railRecs[0], cantDeficiencyMm: 135, appliedCantMm: 180 }, { railway: railStd });
  assert.ok(badIssues.some((i) => i.code === 'CANT_MAX_EXCEEDED'));
  assert.ok(badIssues.some((i) => i.code === 'CANT_DEFICIENCY_EXCEEDED'));

  // Highway superelevation + runoff/runout
  const hwyAln: HorizontalAlignment = {
    ...railAln,
    id: 'hwy_1',
    mode: 'highway',
    pis: [
      { id: 'pi_h', station: 1000, point: { x: 0, y: 500 }, radiusM: 400 },
      { id: 'pi_h_end', station: 1500, point: { x: 300, y: 900 }, radiusM: 0 },
    ],
  };
  const hwyStd = {
    designSpeedKmh: 100,
    maxSuperelevationPct: 8,
    maxSideFrictionF: 0.14,
    runoffLengthMethod: 'formula' as const,
    maxGradePercent: 5,
  };
  const hwyRecs = computeCantOrSuperelevation(hwyAln, { highway: hwyStd });
  assert.equal(hwyRecs.length, 1);
  assert.ok(hwyRecs[0].superelevationPct! >= 2 && hwyRecs[0].superelevationPct! <= 8);
  assert.ok(hwyRecs[0].runoffStartStation! < hwyRecs[0].runoffEndStation!);
  assert.ok(hwyRecs[0].runoutStartStation! < hwyRecs[0].runoutEndStation!);

  // Station equation
  assert.equal(
    resolveDisplayStation(1250, [{ rawStation: 1200, displayStation: 1500 }]),
    1550
  );

  // Unified CorridorProjectModel validator
  const model: CorridorProjectModel = {
    schemaVersion: '1.0',
    mode: 'railway',
    units: { length: 'm', angle: 'deg' },
    standards: { railway: railStd },
    alignments: [railAln],
    profiles: [],
    cantAndSuperelevation: [{ ...railRecs[0], cantDeficiencyMm: 120 }],
  };
  assert.ok(validateCorridorProjectModel(model).some((i) => i.code === 'CANT_DEFICIENCY_EXCEEDED'));
});

test('CadUiState responsive breakpoints, dirty propagation, split clamping, and mixed multi-select rules work cleanly', async () => {
  const {
    DEFAULT_CAD_UI_STATE,
    clampSplitRatio,
    propagateOutOfDate,
    resolveMixedPropertyValue,
    resolveResponsiveLayout,
  } = await import('../src/engine/cadUiState');

  // Desktop >= 1200, Tablet 900-1199, Phone < 900
  assert.equal(resolveResponsiveLayout(1440).tier, 'desktop');
  assert.equal(resolveResponsiveLayout(1440).toolspaceDock, 'left');
  assert.equal(resolveResponsiveLayout(1024).tier, 'tablet');
  assert.equal(resolveResponsiveLayout(1024).toolspaceDock, 'hidden');
  assert.equal(resolveResponsiveLayout(480).tier, 'phone');
  assert.equal(resolveResponsiveLayout(480).toolspaceDock, 'bottom');

  // Split ratio clamped to [0.2, 0.8]
  assert.equal(clampSplitRatio(0.05), 0.2);
  assert.equal(clampSplitRatio(0.95), 0.8);
  assert.equal(clampSplitRatio(0.55), 0.55);

  // Dirty propagation from PI -> Profiles, Cant, Corridors
  const dirty = propagateOutOfDate(DEFAULT_CAD_UI_STATE.toolspace.outOfDateIds, {
    kind: 'PI',
    id: 'pi_1',
    parentId: 'aln_1',
  });
  assert.ok(dirty.includes('profiles:aln_1'));
  assert.ok(dirty.includes('cant:aln_1'));
  assert.ok(dirty.includes('corridors:aln_1'));

  // Mixed multi-select displays < *Varies* >
  assert.equal(resolveMixedPropertyValue(['red', 'red']), 'red');
  assert.equal(resolveMixedPropertyValue([100, 120]), '< *Varies* >');
});

