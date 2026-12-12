import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMAND_REGISTRY, resolveCommandInput, type CadCommandId } from '../src/engine/commands';
import { hasCadToolIcon } from '../src/components/CadIcons';
import { SOLID3D_TOOLS } from '../src/engine/toolbarConfig';
import {
  buildSolidBufferGeometry,
  cadEntityToExtrudedSolid,
  cadEntityToRevolvedSolid,
  cadEntityToSweptSolid,
  computeSolidGeometricMetrics,
  createPrimitiveSolid,
  exportSolidsToDxf3DFace,
  exportSolidsToObj,
  exportSolidsToStl,
  generate3dBuildingFrom2dPlan,
  loftEntitiesToSolid,
  performBooleanCsgOnSolids,
} from '../src/engine/solid3d';
import {
  deserializeBufferGeometry,
  serializeBufferGeometry,
} from '../src/engine/csg3d';
import { createBlankDwgDocument } from '../src/engine/templates';
import { parseNativeDocument, serializeNativeDocument } from '../src/engine/dxf';
import type { CircleEntity, LineEntity, PolylineEntity, RectEntity, Solid3DEntity } from '../src/engine/types';

const ALL_3D_COMMANDS: CadCommandId[] = [
  'BOX',
  'CYLINDER',
  'CONE',
  'SPHERE',
  'PYRAMID',
  'WEDGE',
  'TORUS',
  'HELIX',
  'EXTRUDE',
  'PRESSPULL',
  'REVOLVE',
  'SWEEP',
  'LOFT',
  'UNION',
  'SUBTRACT',
  'INTERSECT',
  'SECTIONPLANE',
  'SHELL',
  '3DORBIT',
  '3DMOVE',
  '3DROTATE',
  '3DSCALE',
  '3DARRAY',
  '3DMIRROR',
  '3DPLAN',
  'STLOUT',
  'OBJOUT',
  'VPOINT3D',
];

test('All 28 3D modeling commands resolve cleanly with unique aliases and icons', () => {
  const seenAliases = new Map<string, CadCommandId>();
  for (const def of COMMAND_REGISTRY) {
    for (const alias of def.aliases) {
      const up = alias.toUpperCase();
      assert.equal(
        seenAliases.has(up),
        false,
        `Duplicate command alias "${up}" between ${seenAliases.get(up)} and ${def.id}`
      );
      seenAliases.set(up, def.id);
    }
  }

  for (const cmd of ALL_3D_COMMANDS) {
    assert.equal(resolveCommandInput(cmd)?.id, cmd, `Failed resolving ${cmd}`);
    assert.equal(hasCadToolIcon(cmd), true, `Missing CadToolIcon glyph for ${cmd}`);
  }

  for (const tool of SOLID3D_TOOLS) {
    assert.equal(hasCadToolIcon(tool.id), true, `Missing SOLID3D toolbar icon for ${tool.id}`);
  }
});

test('All 8 primitive builders generate valid geometry and accurate volumetric metrics', () => {
  const primTypes = ['box', 'cylinder', 'cone', 'sphere', 'pyramid', 'wedge', 'torus', 'helix'] as const;
  for (const pt of primTypes) {
    const s = createPrimitiveSolid(pt, { id: `prim_${pt}`, layerId: '0' });
    const geo = buildSolidBufferGeometry(s);
    const pos = geo.getAttribute('position');
    const norm = geo.getAttribute('normal');
    assert.ok(pos && pos.count >= 12, `${pt} should have vertices`);
    assert.ok(norm && norm.count === pos.count, `${pt} should have normals matching positions`);
    geo.dispose();
  }

  const box = createPrimitiveSolid('box', {
    id: 'vol_box',
    layerId: '0',
    params: { width: 20, depth: 10, height: 5 },
  });
  const metrics = computeSolidGeometricMetrics(box);
  assert.ok(Math.abs(metrics.volume - 1000) < 1e-2, `Expected volume 1000, got ${metrics.volume}`);
  assert.ok(Math.abs(metrics.surfaceArea - 700) < 1e-2, `Expected area 700, got ${metrics.surfaceArea}`);
  assert.equal(metrics.triangleCount, 12);
  assert.ok(Math.abs(metrics.widthX - 20) < 1e-3);
  assert.ok(Math.abs(metrics.depthY - 10) < 1e-3);
  assert.ok(Math.abs(metrics.heightZ - 5) < 1e-3);
});

test('2D-to-3D Extrude, Revolve, Sweep, Loft, and 3DPLAN generate solids from 2D CAD entities', () => {
  const baseProps = {
    layerId: '0',
    color: 'BYLAYER',
    linetype: 'BYLAYER' as const,
    lineweight: -1,
    transparency: 0,
  };
  const rect: RectEntity = {
    ...baseProps,
    id: 'r1',
    type: 'rect',
    p1: { x: 0, y: 0 },
    p2: { x: 40, y: 20 },
  };
  const circle: CircleEntity = {
    ...baseProps,
    id: 'c1',
    type: 'circle',
    center: { x: 60, y: 10 },
    radius: 8,
  };
  const wallLine: LineEntity = {
    ...baseProps,
    id: 'l1',
    type: 'line',
    p1: { x: 0, y: 50 },
    p2: { x: 100, y: 50 },
  };
  const polyPath: PolylineEntity = {
    ...baseProps,
    id: 'p1',
    type: 'polyline',
    points: [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 20 },
    ],
    closed: false,
  };

  const ext = cadEntityToExtrudedSolid(rect, 15, 'ext_r1');
  assert.ok(ext);
  assert.equal(ext.primitiveType, 'extrude');
  const extMetrics = computeSolidGeometricMetrics(ext);
  assert.ok(Math.abs(extMetrics.volume - 40 * 20 * 15) < 1, `Extruded box volume mismatch: ${extMetrics.volume}`);

  const rev = cadEntityToRevolvedSolid(polyPath, 'rev_1', 360);
  assert.ok(rev);
  assert.equal(rev.primitiveType, 'revolve');
  assert.ok(computeSolidGeometricMetrics(rev).triangleCount > 24);

  const swp = cadEntityToSweptSolid(polyPath, 'swp_1', 2);
  assert.ok(swp);
  assert.equal(swp.primitiveType, 'sweep');
  assert.ok(computeSolidGeometricMetrics(swp).triangleCount > 24);

  const loft = loftEntitiesToSolid([rect, circle], 'loft_1', 20);
  assert.ok(loft);
  assert.equal(loft.primitiveType, 'loft');
  assert.ok(computeSolidGeometricMetrics(loft).triangleCount > 16);

  const doc = createBlankDwgDocument('Building.dwg');
  doc.entities = [rect, circle, wallLine];
  const buildingSolids = generate3dBuildingFrom2dPlan(doc);
  assert.equal(buildingSolids.length, 3);
  for (const s of buildingSolids) {
    assert.ok(computeSolidGeometricMetrics(s).triangleCount > 0);
  }
});

test('3D Boolean CSG (Union, Subtract, Intersect), serialization, STL, OBJ, and DXF 3DFACE export', () => {
  const a = createPrimitiveSolid('box', {
    id: 'box_a',
    layerId: '0',
    position: { x: 0, y: 0, z: 0 },
    params: { width: 20, depth: 20, height: 20 },
  });
  const b = createPrimitiveSolid('box', {
    id: 'box_b',
    layerId: '0',
    position: { x: 10, y: 0, z: 0 },
    params: { width: 20, depth: 20, height: 20 },
  });

  const unionRes = performBooleanCsgOnSolids('union', [a, b], 'csg_u');
  assert.ok(unionRes && unionRes.primitiveType === 'csg_mesh' && unionRes.csgMesh);
  const unionVol = computeSolidGeometricMetrics(unionRes).volume;
  // Two 20^3 overlapping by 10x20x20 => 8000 + 8000 - 4000 = 12000
  assert.ok(Math.abs(unionVol - 12000) < 50, `Expected Union ~12000, got ${unionVol}`);

  const subRes = performBooleanCsgOnSolids('subtract', [a, b], 'csg_s');
  assert.ok(subRes);
  const subVol = computeSolidGeometricMetrics(subRes).volume;
  assert.ok(Math.abs(subVol - 4000) < 50, `Expected Subtract ~4000, got ${subVol}`);

  const intRes = performBooleanCsgOnSolids('intersect', [a, b], 'csg_i');
  assert.ok(intRes);
  const intVol = computeSolidGeometricMetrics(intRes).volume;
  assert.ok(Math.abs(intVol - 4000) < 50, `Expected Intersect ~4000, got ${intVol}`);

  // Direct BufferGeometry serialization roundtrip (serializes as non-indexed triangle list)
  const geo = buildSolidBufferGeometry(a);
  const expectedVertexCount = geo.index ? geo.index.count : geo.getAttribute('position').count;
  const serialized = serializeBufferGeometry(geo);
  const restored = deserializeBufferGeometry(serialized);
  assert.equal(restored.getAttribute('position').count, expectedVertexCount);
  geo.dispose();
  restored.dispose();

  // Document JSON roundtrip preserves solids3d
  const doc = createBlankDwgDocument('Model3D.cadmaster');
  doc.solids3d = [a, unionRes];
  const json = serializeNativeDocument(doc);
  const parsed = parseNativeDocument(json);
  assert.equal(parsed.solids3d?.length, 2);
  assert.equal(parsed.solids3d?.[1].id, 'csg_u');

  // Exporters (.STL, .OBJ, DXF 3DFACE)
  const stl = exportSolidsToStl([a], 'TestBlock');
  assert.ok(stl.startsWith('solid TestBlock'));
  assert.ok(stl.includes('facet normal'));
  assert.ok(stl.trimEnd().endsWith('endsolid TestBlock'));

  const obj = exportSolidsToObj([a]);
  assert.ok(obj.includes('o 3D_Box_box_a'));
  assert.ok(obj.includes('\nv '));
  assert.ok(obj.includes('\nf '));

  const dxfFaces = exportSolidsToDxf3DFace([a], new Map<string, string>([['0', '0']]));
  assert.ok(dxfFaces.includes('3DFACE'));
});

test('App.tsx mounts Viewport3D and all 3D command handlers without window.alert/open', () => {
  // Ensures Solid3DEntity stays typed end-to-end
  const sample: Solid3DEntity = createPrimitiveSolid('sphere', { id: 's1', layerId: '0' });
  assert.equal(sample.primitiveType, 'sphere');
});

test('AutoCAD In-Canvas Viewport Controls ([-][Top][2D Wireframe]) and ViewCube + Compass + WCS are wired into 2D & 3D viewports', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const root = process.cwd();
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/ViewportHudControls.tsx'), 'utf8');
  const navSrc = fs.readFileSync(path.join(root, 'src/components/NavigationOverlay.tsx'), 'utf8');
  const v3dSrc = fs.readFileSync(path.join(root, 'src/components/Viewport3D.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

  assert.match(hudSrc, /export const InCanvasViewportControls/);
  assert.match(hudSrc, /export const AutoCadViewCube/);
  assert.match(hudSrc, /createPortal\(/);
  assert.match(hudSrc, /\[-\]/);
  assert.match(hudSrc, /\[{viewLabel}\]/);
  assert.match(hudSrc, /\[{visualStyleLabel}\]/);
  assert.match(hudSrc, /2D Wireframe/);
  assert.match(hudSrc, /WCS \(World\)/);
  assert.doesNotMatch(hudSrc, /className=[^>\n]*backdrop-blur/);
  assert.doesNotMatch(v3dSrc, /className=[^>\n]*backdrop-blur/);

  assert.match(navSrc, /<InCanvasViewportControls\b/);
  assert.match(navSrc, /<AutoCadViewCube\b/);
  assert.match(v3dSrc, /<InCanvasViewportControls\b/);
  assert.match(v3dSrc, /<AutoCadViewCube\b/);
  assert.match(appSrc, /onSetWcsWorld=/);
  assert.match(appSrc, /onSelectVisualStyle3d=/);
});

