import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSnapPoint } from '../src/engine/snapping';
import { parseCoordinateInput, resolveCommandInput } from '../src/engine/commands';
import { DEFAULT_SETTINGS } from '../src/engine/templates';
import type { CircleEntity, LineEntity } from '../src/engine/types';

const base = {
  layerId: '0',
  color: 'BYLAYER',
  linetype: 'Continuous' as const,
  lineweight: 0.25,
  transparency: 0,
};

test('OSNAP resolves Endpoint, Midpoint, Center, Quadrant, and Intersection accurately', () => {
  const l1: LineEntity = { ...base, id: 'l1', type: 'line', p1: { x: 0, y: 0 }, p2: { x: 100, y: 0 } };
  const l2: LineEntity = { ...base, id: 'l2', type: 'line', p1: { x: 50, y: -50 }, p2: { x: 50, y: 50 } };
  const c1: CircleEntity = { ...base, id: 'c1', type: 'circle', center: { x: 300, y: 300 }, radius: 50 };

  const endSnap = resolveSnapPoint({ x: 3, y: 2 }, [l1, l2, c1], DEFAULT_SETTINGS, 12);
  assert.equal(endSnap?.mode, 'endpoint');
  assert.deepEqual(endSnap?.point, { x: 0, y: 0 });

  const interSnap = resolveSnapPoint({ x: 51, y: 2 }, [l1, l2], DEFAULT_SETTINGS, 12);
  assert.ok(interSnap && (interSnap.mode === 'intersection' || interSnap.mode === 'midpoint'));
  assert.ok(Math.abs(interSnap.point.x - 50) < 1e-6);
  assert.ok(Math.abs(interSnap.point.y - 0) < 1e-6);

  const centerSnap = resolveSnapPoint({ x: 303, y: 298 }, [c1], DEFAULT_SETTINGS, 12);
  assert.equal(centerSnap?.mode, 'center');
  assert.deepEqual(centerSnap?.point, { x: 300, y: 300 });

  const quadSnap = resolveSnapPoint({ x: 351, y: 302 }, [c1], DEFAULT_SETTINGS, 12);
  assert.equal(quadSnap?.mode, 'quadrant');
  assert.deepEqual(quadSnap?.point, { x: 350, y: 300 });
});

test('Ortho and Polar constraints compute exact coordinates', () => {
  const orthoSettings = { ...DEFAULT_SETTINGS, osnap: false, ortho: true, polar: false };
  const orthoSnap = resolveSnapPoint({ x: 180, y: 15 }, [], orthoSettings, 10, { x: 100, y: 0 });
  assert.equal(orthoSnap?.mode, 'ortho');
  assert.deepEqual(orthoSnap?.point, { x: 180, y: 0 });

  const polarSettings = { ...DEFAULT_SETTINGS, osnap: false, ortho: false, polar: true, polarAngle: 45 };
  const polarSnap = resolveSnapPoint({ x: 198, y: 102 }, [], polarSettings, 10, { x: 100, y: 0 });
  assert.equal(polarSnap?.mode, 'polar');
  assert.ok(Math.abs((polarSnap!.point.x - 100) - polarSnap!.point.y) < 1e-5);
});

test('Command registry aliases and Cartesian/Polar/Relative coordinate inputs', () => {
  assert.equal(resolveCommandInput('L')?.id, 'LINE');
  assert.equal(resolveCommandInput('dli')?.id, 'DIMLINEAR');
  assert.equal(resolveCommandInput('REC')?.id, 'RECTANG');
  assert.equal(resolveCommandInput('cha')?.id, 'CHAMFER');

  assert.deepEqual(parseCoordinateInput('125.5, -40', null, null), { x: 125.5, y: -40 });
  assert.deepEqual(parseCoordinateInput('@50, 25', { x: 100, y: 100 }, null), { x: 150, y: 125 });

  const pol = parseCoordinateInput('@100<90', { x: 10, y: 20 }, null);
  assert.ok(pol);
  assert.ok(Math.abs(pol.x - 10) < 1e-6);
  assert.ok(Math.abs(pol.y - 120) < 1e-6);
});
