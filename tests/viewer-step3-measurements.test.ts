import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EXTENDED_SNAP,
  buildMeasurementsCsv,
  computeCalibrationScale,
  createAngleMeasurement,
  createAreaMeasurement,
  createDistanceMeasurement,
  createPolylineDistanceMeasurement,
  createRadiusMeasurement,
  findViewerSnapExtended,
  formatAreaValue,
  formatLengthValue,
  normalizeDrawingUnit,
  type MeasureUnitSettings,
} from '../src/viewer/ui/viewerMeasurements';
import type { ViewerEntity } from '../src/viewer/types';

test('unit normalization, conversions, decimal formatting, and calibration work accurately', () => {
  assert.equal(normalizeDrawingUnit('Millimeters'), 'mm');
  assert.equal(normalizeDrawingUnit('m'), 'm');
  assert.equal(normalizeDrawingUnit('Inches'), 'in');
  assert.equal(normalizeDrawingUnit('feet'), 'ft');

  const mToMm: MeasureUnitSettings = { fileUnit: 'm', displayUnit: 'mm', decimals: 1, calibratedScale: null };
  assert.equal(formatLengthValue(2.5, mToMm), '2500.0 mm');

  const mToFt: MeasureUnitSettings = { fileUnit: 'm', displayUnit: 'ft', decimals: 2, calibratedScale: null };
  assert.equal(formatLengthValue(1, mToFt), '3.28 ft');

  const mArea: MeasureUnitSettings = { fileUnit: 'm', displayUnit: 'm', decimals: 2, calibratedScale: null };
  assert.equal(formatAreaValue(12.345, mArea), '12.35 m²');

  // Calibration: 10 raw units represents 25 real meters -> scale 2.5
  const scale = computeCalibrationScale({ x: 0, y: 0 }, { x: 10, y: 0 }, 25);
  assert.equal(scale, 2.5);
  const calibrated: MeasureUnitSettings = { fileUnit: 'mm', displayUnit: 'm', decimals: 2, calibratedScale: scale };
  assert.equal(formatLengthValue(4, calibrated), '10.00 m');
  assert.equal(formatAreaValue(16, calibrated), '100.00 m²');
});

test('all 5 measurement tools compute exact geometry values', () => {
  const dist = createDistanceMeasurement({ x: 0, y: 0 }, { x: 3, y: 4 }, 'd1');
  assert.equal(dist.rawLength, 5);
  assert.equal(dist.dx, 3);
  assert.equal(dist.dy, 4);

  const pl = createPolylineDistanceMeasurement(
    [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 5 }, { x: 20, y: 5 }],
    'p1'
  );
  assert.equal(pl.rawLength, 25);
  assert.deepEqual(pl.rawSegments, [10, 5, 10]);

  const area = createAreaMeasurement(
    [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 20 }, { x: 0, y: 20 }],
    'a1'
  );
  assert.equal(area.rawArea, 200);
  assert.equal(area.rawPerimeter, 60);

  const ang90 = createAngleMeasurement({ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 10 }, 'an1');
  assert.ok(Math.abs(ang90.angleDeg - 90) < 1e-6);

  const ang45 = createAngleMeasurement({ x: 10, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 10 }, 'an2');
  assert.ok(Math.abs(ang45.angleDeg - 45) < 1e-6);

  const circle: Extract<ViewerEntity, { type: 'circle' }> = {
    id: 'c1',
    type: 'circle',
    layerId: '0',
    center: { x: 10, y: 10 },
    radius: 7,
  };
  const rad = createRadiusMeasurement(circle, undefined, 'r1');
  assert.equal(rad.radius, 7);
  assert.equal(rad.diameter, 14);
  assert.ok(Math.abs(rad.rawArea - Math.PI * 49) < 1e-6);
});

test('intersection snap detects line-line and line-circle intersections and respects master/layer toggles', () => {
  const entities: ViewerEntity[] = [
    { id: 'l1', type: 'line', layerId: 'A', p1: { x: 0, y: 0 }, p2: { x: 20, y: 20 } },
    { id: 'l2', type: 'line', layerId: 'A', p1: { x: 0, y: 20 }, p2: { x: 20, y: 0 } },
    { id: 'l3', type: 'line', layerId: 'B', p1: { x: 50, y: 0 }, p2: { x: 50, y: 40 } },
    { id: 'c1', type: 'circle', layerId: 'B', center: { x: 50, y: 20 }, radius: 10 },
  ];
  const allVis = new Set(['A', 'B']);

  // Line-line intersection at (10, 10)
  const hitLL = findViewerSnapExtended({ x: 10.2, y: 9.8 }, entities, allVis, { ...DEFAULT_EXTENDED_SNAP, endpoint: false, midpoint: false, center: false }, 2);
  assert.equal(hitLL?.kind, 'intersection');
  assert.ok(Math.abs(hitLL!.point.x - 10) < 1e-6 && Math.abs(hitLL!.point.y - 10) < 1e-6);

  // Line-circle intersection at (50, 30)
  const hitLC = findViewerSnapExtended({ x: 50.2, y: 30.2 }, entities, allVis, { ...DEFAULT_EXTENDED_SNAP, endpoint: false, midpoint: false, center: false }, 2);
  assert.equal(hitLC?.kind, 'intersection');
  assert.ok(Math.abs(hitLC!.point.x - 50) < 1e-6 && Math.abs(hitLC!.point.y - 30) < 1e-6);

  // Master toggle off -> no snap
  assert.equal(findViewerSnapExtended({ x: 10, y: 10 }, entities, allVis, { ...DEFAULT_EXTENDED_SNAP, enabled: false }, 5), null);

  // Hidden layer B -> no intersection at (50, 30)
  assert.equal(findViewerSnapExtended({ x: 50, y: 30 }, entities, new Set(['A']), DEFAULT_EXTENDED_SNAP, 2), null);
});

test('CSV export produces valid headers and unit-converted rows', () => {
  const items = [
    createDistanceMeasurement({ x: 0, y: 0 }, { x: 3, y: 4 }, 'd1'),
    createAreaMeasurement([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 5 }, { x: 0, y: 5 }], 'a1'),
  ];
  const csv = buildMeasurementsCsv(items, { fileUnit: 'm', displayUnit: 'mm', decimals: 0, calibratedScale: null });
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].startsWith('ID,Type,Primary Value,Unit'));
  assert.ok(lines[1].includes('5000,mm'));
  assert.ok(lines[2].includes('10000000,mm^2'));
});
