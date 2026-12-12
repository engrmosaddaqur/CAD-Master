import * as THREE from 'three';
import type {
  Cad3DMaterialPreset,
  CadEntity,
  DrawingDocument,
  Point2D,
  Point3D,
  Solid3DEntity,
  Solid3DParams,
  Solid3DPrimitiveType,
} from './types';
import {
  deserializeBufferGeometry,
  intersectGeometries,
  serializeBufferGeometry,
  subtractGeometries,
  unionGeometries,
} from './csg3d';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _cross = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();

/**
 * Maps CAD WCS (X right, Y forward/plan-up, Z vertical-elevation)
 * into right-handed Three.js space (X right, Y vertical-up, -Z forward).
 */
export function cadToThreePos(p: Point3D): THREE.Vector3 {
  return new THREE.Vector3(p.x, p.z, -p.y);
}

export function threeToCadPos(v: THREE.Vector3): Point3D {
  return { x: v.x, y: -v.z, z: v.y };
}

export function cadRotationToThreeEuler(rotDeg: Point3D): THREE.Euler {
  // CAD (rx, ry, rz) maps cleanly to Three Euler (rx, rz, -ry) in YXZ or XYZ order
  return new THREE.Euler(
    THREE.MathUtils.degToRad(rotDeg.x || 0),
    THREE.MathUtils.degToRad(rotDeg.z || 0),
    THREE.MathUtils.degToRad(-(rotDeg.y || 0)),
    'YXZ'
  );
}

export function threeEulerToCadRotation(euler: THREE.Euler): Point3D {
  const e = euler.clone().reorder('YXZ');
  return {
    x: Number(THREE.MathUtils.radToDeg(e.x).toFixed(2)),
    y: Number(THREE.MathUtils.radToDeg(-e.z).toFixed(2)),
    z: Number(THREE.MathUtils.radToDeg(e.y).toFixed(2)),
  };
}

export function getSolidThreeMatrix(solid: Solid3DEntity): THREE.Matrix4 {
  _pos.copy(cadToThreePos(solid.position));
  _euler.copy(cadRotationToThreeEuler(solid.rotation));
  _quat.setFromEuler(_euler);
  _scale.set(solid.scale.x || 1, solid.scale.z || 1, solid.scale.y || 1);
  return new THREE.Matrix4().compose(_pos, _quat, _scale);
}

export interface Cad3DMaterialDefinition {
  id: Cad3DMaterialPreset;
  label: string;
  baseColor: string;
  roughness: number;
  metalness: number;
  transmission?: number;
  opacity?: number;
  clearcoat?: number;
  textureKind: 'none' | 'brushed' | 'concrete' | 'wood' | 'brick' | 'slate';
}

export const CAD_3D_MATERIAL_PRESETS: Record<Cad3DMaterialPreset, Cad3DMaterialDefinition> = {
  layer_color: {
    id: 'layer_color',
    label: 'By Layer / Object Color',
    baseColor: '#7ca3c4',
    roughness: 0.48,
    metalness: 0.12,
    textureKind: 'none',
  },
  brushed_steel: {
    id: 'brushed_steel',
    label: 'Brushed Steel',
    baseColor: '#b9c4cf',
    roughness: 0.3,
    metalness: 0.9,
    textureKind: 'brushed',
  },
  anodized_aluminum: {
    id: 'anodized_aluminum',
    label: 'Anodized Aluminum',
    baseColor: '#8d99a6',
    roughness: 0.36,
    metalness: 0.85,
    textureKind: 'brushed',
  },
  architectural_concrete: {
    id: 'architectural_concrete',
    label: 'Architectural Concrete',
    baseColor: '#989b9d',
    roughness: 0.88,
    metalness: 0.04,
    textureKind: 'concrete',
  },
  warm_timber: {
    id: 'warm_timber',
    label: 'Warm Oak Timber',
    baseColor: '#a87447',
    roughness: 0.65,
    metalness: 0.02,
    clearcoat: 0.15,
    textureKind: 'wood',
  },
  red_brick: {
    id: 'red_brick',
    label: 'Masonry Brick',
    baseColor: '#9f4e3c',
    roughness: 0.9,
    metalness: 0.02,
    textureKind: 'brick',
  },
  tempered_glass: {
    id: 'tempered_glass',
    label: 'Tempered Curtain Glass',
    baseColor: '#a6ddf2',
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.72,
    opacity: 0.38,
    clearcoat: 0.8,
    textureKind: 'none',
  },
  matte_plaster: {
    id: 'matte_plaster',
    label: 'Architectural Plaster',
    baseColor: '#e4e2dc',
    roughness: 0.92,
    metalness: 0.0,
    textureKind: 'concrete',
  },
  copper_brass: {
    id: 'copper_brass',
    label: 'Architectural Brass',
    baseColor: '#c9934c',
    roughness: 0.28,
    metalness: 0.88,
    textureKind: 'brushed',
  },
  dark_slate: {
    id: 'dark_slate',
    label: 'Dark Basalt Slate',
    baseColor: '#3d4550',
    roughness: 0.78,
    metalness: 0.08,
    textureKind: 'slate',
  },
};

export function createProceduralSurfaceTexture(
  kind: Cad3DMaterialDefinition['textureKind'],
  baseHex: string,
  anisotropy = 4
): THREE.CanvasTexture | null {
  if (kind === 'none' || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'brushed') {
    for (let y = 0; y < 256; y += 2) {
      const alpha = ((y * 37) % 19) * 0.004 + 0.02;
      ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
      ctx.fillRect(0, y, 256, 1);
    }
  } else if (kind === 'concrete' || kind === 'slate') {
    for (let i = 0; i < 1400; i++) {
      const x = (i * 73) % 256;
      const y = (i * 139) % 256;
      const w = ((i * 17) % 4) + 1;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, w, w);
    }
  } else if (kind === 'wood') {
    for (let y = 0; y < 256; y += 3) {
      const wave = Math.sin(y * 0.09) * 0.08;
      ctx.fillStyle = wave > 0 ? `rgba(60,30,10,${wave + 0.05})` : `rgba(230,190,140,${Math.abs(wave) + 0.03})`;
      ctx.fillRect(0, y, 256, 2);
    }
  } else if (kind === 'brick') {
    const rowH = 32;
    const brickW = 64;
    ctx.strokeStyle = 'rgba(220,215,205,0.55)';
    ctx.lineWidth = 3;
    for (let row = 0; row < 8; row++) {
      const y = row * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 0 : brickW / 2;
      for (let x = offset; x < 256; x += brickW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildWedgeGeometry(w: number, d: number, h: number): THREE.BufferGeometry {
  const hw = w / 2;
  const hd = d / 2;
  // Wedge seated at y=0..h, full height at -hw (back-left), sloped down to y=0 at +hw (front-right)
  const vertices = new Float32Array([
    // Bottom face (y = 0)
    -hw, 0, -hd,   hw, 0, -hd,   hw, 0, hd,
    -hw, 0, -hd,   hw, 0, hd,   -hw, 0, hd,
    // Back vertical face (x = -hw)
    -hw, 0, -hd,  -hw, 0, hd,   -hw, h, hd,
    -hw, 0, -hd,  -hw, h, hd,   -hw, h, -hd,
    // Sloped top ramp (-hw,h -> +hw,0)
    -hw, h, -hd,  -hw, h, hd,    hw, 0, hd,
    -hw, h, -hd,   hw, 0, hd,    hw, 0, -hd,
    // Front triangle (z = +hd)
    -hw, 0, hd,    hw, 0, hd,   -hw, h, hd,
    // Rear triangle (z = -hd)
    -hw, 0, -hd,  -hw, h, -hd,   hw, 0, -hd,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function buildBeveledBoxGeometry(w: number, d: number, h: number, bevel: number): THREE.BufferGeometry {
  const r = Math.min(bevel, Math.min(w, d, h) * 0.25);
  const iw = Math.max(0.1, w - r * 2);
  const id = Math.max(0.1, d - r * 2);
  const shape = new THREE.Shape();
  const hx = iw / 2;
  const hy = id / 2;
  shape.moveTo(-hx, -hy);
  shape.lineTo(hx, -hy);
  shape.lineTo(hx, hy);
  shape.lineTo(-hx, hy);
  shape.closePath();

  const innerH = Math.max(0.1, h - r * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
  });
  // ExtrudeGeometry depth starts at 0..innerH and bevel adds -r..innerH+r along Z
  geo.translate(0, 0, r);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function buildExtrudedProfileGeometry(
  profilePoints: Point2D[],
  holeLoops: Point2D[][] | undefined,
  height: number,
  bevelSize = 0
): THREE.BufferGeometry {
  if (profilePoints.length < 3) {
    return new THREE.BoxGeometry(10, Math.max(0.5, height), 10).translate(0, Math.max(0.5, height) / 2, 0);
  }
  const shape = new THREE.Shape();
  shape.moveTo(profilePoints[0].x, profilePoints[0].y);
  for (let i = 1; i < profilePoints.length; i++) {
    shape.lineTo(profilePoints[i].x, profilePoints[i].y);
  }
  shape.closePath();

  if (holeLoops && holeLoops.length > 0) {
    for (const hole of holeLoops) {
      if (hole.length < 3) continue;
      const path = new THREE.Path();
      path.moveTo(hole[0].x, hole[0].y);
      for (let i = 1; i < hole.length; i++) {
        path.lineTo(hole[i].x, hole[i].y);
      }
      path.closePath();
      shape.holes.push(path);
    }
  }

  const h = Math.max(0.1, Math.abs(height));
  const useBevel = bevelSize > 0.001 && bevelSize < h * 0.4;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: useBevel ? Math.max(0.05, h - bevelSize * 2) : h,
    bevelEnabled: useBevel,
    bevelThickness: useBevel ? bevelSize : 0,
    bevelSize: useBevel ? bevelSize : 0,
    bevelSegments: useBevel ? 2 : 1,
    curveSegments: 24,
  });
  if (useBevel) {
    geo.translate(0, 0, bevelSize);
  }
  // Map CAD shape (x, y, z_depth) -> Three (x, z_depth, -y)
  geo.rotateX(-Math.PI / 2);
  if (height < 0) {
    geo.translate(0, height, 0);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function resampleClosedRing(points: Point2D[], count: number): Point2D[] {
  if (points.length === 0) return Array.from({ length: count }, () => ({ x: 0, y: 0 }));
  const closed = [...points, points[0]];
  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < closed.length; i++) {
    total += Math.hypot(closed[i].x - closed[i - 1].x, closed[i].y - closed[i - 1].y);
    cumLen.push(total);
  }
  if (total < 1e-6) {
    return Array.from({ length: count }, () => ({ ...points[0] }));
  }
  const res: Point2D[] = [];
  for (let s = 0; s < count; s++) {
    const target = (s / count) * total;
    let idx = 0;
    while (idx < cumLen.length - 2 && cumLen[idx + 1] < target) idx++;
    const segLen = Math.max(1e-6, cumLen[idx + 1] - cumLen[idx]);
    const t = (target - cumLen[idx]) / segLen;
    res.push({
      x: closed[idx].x + (closed[idx + 1].x - closed[idx].x) * t,
      y: closed[idx].y + (closed[idx + 1].y - closed[idx].y) * t,
    });
  }
  return res;
}

function buildLoftGeometry(stations: Array<{ points: Point2D[]; z: number }>): THREE.BufferGeometry {
  if (stations.length < 2) {
    return new THREE.BoxGeometry(10, 10, 10).translate(0, 5, 0);
  }
  const sorted = [...stations].sort((a, b) => a.z - b.z);
  const segs = 40;
  const rings = sorted.map((st) => ({
    z: st.z,
    pts: resampleClosedRing(st.points, segs),
  }));

  const positions: number[] = [];
  const pushTri = (a: Point3D, b: Point3D, c: Point3D) => {
    const ta = cadToThreePos(a);
    const tb = cadToThreePos(b);
    const tc = cadToThreePos(c);
    positions.push(ta.x, ta.y, ta.z, tb.x, tb.y, tb.z, tc.x, tc.y, tc.z);
  };

  // Side skinning between adjacent rings
  for (let r = 0; r < rings.length - 1; r++) {
    const low = rings[r];
    const high = rings[r + 1];
    for (let i = 0; i < segs; i++) {
      const next = (i + 1) % segs;
      const p00: Point3D = { x: low.pts[i].x, y: low.pts[i].y, z: low.z };
      const p10: Point3D = { x: low.pts[next].x, y: low.pts[next].y, z: low.z };
      const p01: Point3D = { x: high.pts[i].x, y: high.pts[i].y, z: high.z };
      const p11: Point3D = { x: high.pts[next].x, y: high.pts[next].y, z: high.z };
      pushTri(p00, p10, p11);
      pushTri(p00, p11, p01);
    }
  }

  // Bottom cap
  const bot = rings[0];
  const botCenter = bot.pts.reduce((acc, p) => ({ x: acc.x + p.x / segs, y: acc.y + p.y / segs }), { x: 0, y: 0 });
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    pushTri(
      { x: botCenter.x, y: botCenter.y, z: bot.z },
      { x: bot.pts[next].x, y: bot.pts[next].y, z: bot.z },
      { x: bot.pts[i].x, y: bot.pts[i].y, z: bot.z }
    );
  }

  // Top cap
  const top = rings[rings.length - 1];
  const topCenter = top.pts.reduce((acc, p) => ({ x: acc.x + p.x / segs, y: acc.y + p.y / segs }), { x: 0, y: 0 });
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    pushTri(
      { x: topCenter.x, y: topCenter.y, z: top.z },
      { x: top.pts[i].x, y: top.pts[i].y, z: top.z },
      { x: top.pts[next].x, y: top.pts[next].y, z: top.z }
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function applyHollowShellApproximation(geo: THREE.BufferGeometry, wallThickness = 1): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return geo;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bb.getSize(size);
  bb.getCenter(center);

  const t = Math.max(0.2, Math.min(wallThickness, Math.min(size.x, size.y, size.z) * 0.35));
  const sx = Math.max(0.15, (size.x - t * 2) / Math.max(0.01, size.x));
  const sy = Math.max(0.15, (size.y - t) / Math.max(0.01, size.y));
  const sz = Math.max(0.15, (size.z - t * 2) / Math.max(0.01, size.z));

  const cutter = geo.clone();
  cutter.translate(-center.x, -bb.min.y, -center.z);
  cutter.scale(sx, sy, sz);
  cutter.translate(center.x, bb.min.y + t * 1.15, center.z);

  try {
    const hollowed = subtractGeometries(geo, cutter);
    cutter.dispose();
    if (hollowed.getAttribute('position')?.count > 0) {
      geo.dispose();
      return hollowed;
    }
    hollowed.dispose();
  } catch {
    cutter.dispose();
  }
  return geo;
}

/**
 * Builds the Three.js BufferGeometry in local space for any Solid3DEntity.
 * All primitives seat their bottom bounding face at Three Y = 0 (CAD Z = 0).
 */
export function buildSolidBufferGeometry(solid: Solid3DEntity): THREE.BufferGeometry {
  const p = solid.params || {};
  let geo: THREE.BufferGeometry;

  switch (solid.primitiveType) {
    case 'box': {
      const w = Math.max(0.2, p.width ?? 20);
      const d = Math.max(0.2, p.depth ?? 20);
      const h = Math.max(0.2, p.height ?? 20);
      if ((p.bevelSize ?? 0) > 0.01) {
        geo = buildBeveledBoxGeometry(w, d, h, p.bevelSize!);
      } else {
        geo = new THREE.BoxGeometry(w, h, d);
        geo.translate(0, h / 2, 0);
      }
      break;
    }
    case 'cylinder': {
      const r = Math.max(0.2, p.radius ?? 10);
      const h = Math.max(0.2, p.height ?? 25);
      geo = new THREE.CylinderGeometry(r, r, h, Math.max(12, Math.round(p.sides ?? 36)));
      geo.translate(0, h / 2, 0);
      break;
    }
    case 'cone': {
      const rBot = Math.max(0.2, p.radiusBottom ?? p.radius ?? 12);
      const rTop = Math.max(0, p.radiusTop ?? 0);
      const h = Math.max(0.2, p.height ?? 25);
      geo = new THREE.CylinderGeometry(rTop, rBot, h, Math.max(12, Math.round(p.sides ?? 36)));
      geo.translate(0, h / 2, 0);
      break;
    }
    case 'sphere': {
      const r = Math.max(0.2, p.radius ?? 12);
      geo = new THREE.SphereGeometry(r, 32, 24);
      geo.translate(0, r, 0);
      break;
    }
    case 'pyramid': {
      const r = Math.max(0.2, p.radiusBottom ?? p.radius ?? 14);
      const rTop = Math.max(0, p.radiusTop ?? 0);
      const h = Math.max(0.2, p.height ?? 22);
      const sides = Math.max(3, Math.round(p.sides ?? 4));
      geo = new THREE.CylinderGeometry(rTop, r, h, sides, 1);
      geo.rotateY(Math.PI / sides);
      geo.translate(0, h / 2, 0);
      break;
    }
    case 'wedge': {
      const w = Math.max(0.2, p.width ?? 24);
      const d = Math.max(0.2, p.depth ?? 16);
      const h = Math.max(0.2, p.height ?? 14);
      geo = buildWedgeGeometry(w, d, h);
      break;
    }
    case 'torus': {
      const major = Math.max(1, p.majorRadius ?? p.radius ?? 14);
      const tube = Math.max(0.2, p.tubeRadius ?? 3.5);
      geo = new THREE.TorusGeometry(major, tube, 20, 48);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, tube, 0);
      break;
    }
    case 'helix': {
      const r = Math.max(1, p.radius ?? 10);
      const h = Math.max(1, p.height ?? 30);
      const turns = Math.max(0.5, p.turns ?? 4);
      const tube = Math.max(0.2, p.tubeRadius ?? 1.4);
      const pts: THREE.Vector3[] = [];
      const steps = Math.max(48, Math.round(turns * 28));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = t * turns * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(ang) * r, tube + t * h, -Math.sin(ang) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      geo = new THREE.TubeGeometry(curve, steps, tube, 14, false);
      break;
    }
    case 'extrude':
    case 'wall': {
      geo = buildExtrudedProfileGeometry(
        p.profilePoints || [
          { x: -10, y: -10 },
          { x: 10, y: -10 },
          { x: 10, y: 10 },
          { x: -10, y: 10 },
        ],
        p.holeLoops,
        p.height ?? 20,
        p.bevelSize ?? 0
      );
      break;
    }
    case 'revolve': {
      const profile = p.profilePoints || [
        { x: 3, y: 0 },
        { x: 10, y: 0 },
        { x: 12, y: 10 },
        { x: 6, y: 18 },
        { x: 8, y: 24 },
        { x: 3, y: 24 },
      ];
      const vecs = profile.map((pt) => new THREE.Vector2(Math.max(0.05, Math.abs(pt.x)), pt.y));
      const angleRad = THREE.MathUtils.degToRad(Math.max(10, Math.min(360, p.sweepAngleDeg ?? 360)));
      geo = new THREE.LatheGeometry(vecs, 36, 0, angleRad);
      geo.computeBoundingBox();
      if (geo.boundingBox && geo.boundingBox.min.y < 0) {
        geo.translate(0, -geo.boundingBox.min.y, 0);
      }
      geo.computeVertexNormals();
      break;
    }
    case 'sweep': {
      const pathPts = p.pathPoints && p.pathPoints.length >= 2
        ? p.pathPoints
        : [
            { x: -15, y: 0, z: 0 },
            { x: 0, y: 10, z: 0 },
            { x: 15, y: 0, z: 0 },
          ];
      const curvePts = pathPts.map(cadToThreePos);
      const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.15);
      const tube = Math.max(0.2, p.tubeRadius ?? 2);
      geo = new THREE.TubeGeometry(curve, Math.max(24, curvePts.length * 14), tube, 16, false);
      break;
    }
    case 'loft': {
      geo = buildLoftGeometry(
        p.loftProfiles || [
          {
            z: 0,
            points: [
              { x: -12, y: -12 },
              { x: 12, y: -12 },
              { x: 12, y: 12 },
              { x: -12, y: 12 },
            ],
          },
          {
            z: 24,
            points: Array.from({ length: 16 }, (_, i) => {
              const a = (i / 16) * Math.PI * 2;
              return { x: Math.cos(a) * 6, y: Math.sin(a) * 6 };
            }),
          },
        ]
      );
      break;
    }
    case 'csg_mesh': {
      if (solid.csgMesh) {
        geo = deserializeBufferGeometry(solid.csgMesh);
      } else {
        geo = new THREE.BoxGeometry(10, 10, 10).translate(0, 5, 0);
      }
      break;
    }
  }

  if (p.hollowShell && solid.primitiveType !== 'csg_mesh' && solid.primitiveType !== 'helix' && solid.primitiveType !== 'sweep') {
    geo = applyHollowShellApproximation(geo, p.wallThickness ?? 1.5);
  }

  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

export function createPrimitiveSolid(
  primitiveType: Exclude<Solid3DPrimitiveType, 'extrude' | 'revolve' | 'sweep' | 'loft' | 'wall' | 'csg_mesh'>,
  opts: {
    id: string;
    name?: string;
    layerId: string;
    color?: string;
    materialPreset?: Cad3DMaterialPreset;
    position?: Point3D;
    params?: Partial<Solid3DParams>;
  }
): Solid3DEntity {
  const defaultParams: Record<typeof primitiveType, Solid3DParams> = {
    box: { width: 24, depth: 24, height: 20, bevelSize: 0 },
    cylinder: { radius: 10, height: 28, sides: 36 },
    cone: { radiusBottom: 12, radiusTop: 0, height: 26, sides: 36 },
    sphere: { radius: 12 },
    pyramid: { radiusBottom: 14, radiusTop: 0, height: 24, sides: 4 },
    wedge: { width: 26, depth: 18, height: 15 },
    torus: { majorRadius: 14, tubeRadius: 3.5 },
    helix: { radius: 10, height: 32, turns: 4, tubeRadius: 1.2 },
  };
  const labels: Record<typeof primitiveType, string> = {
    box: '3D Box',
    cylinder: '3D Cylinder',
    cone: '3D Cone',
    sphere: '3D Sphere',
    pyramid: '3D Pyramid',
    wedge: '3D Wedge',
    torus: '3D Torus',
    helix: '3D Helix',
  };
  return {
    id: opts.id,
    name: opts.name || labels[primitiveType],
    primitiveType,
    layerId: opts.layerId,
    color: opts.color || 'BYLAYER',
    materialPreset: opts.materialPreset || 'layer_color',
    position: opts.position || { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: { ...defaultParams[primitiveType], ...(opts.params || {}) },
    visible: true,
    locked: false,
  };
}

/**
 * Extracts a closed 2D polygon loop (in CAD XY) from a CadEntity if possible.
 */
export function extractClosedProfileFromEntity(entity: CadEntity): Point2D[] | null {
  switch (entity.type) {
    case 'rect': {
      const minX = Math.min(entity.p1.x, entity.p2.x);
      const maxX = Math.max(entity.p1.x, entity.p2.x);
      const minY = Math.min(entity.p1.y, entity.p2.y);
      const maxY = Math.max(entity.p1.y, entity.p2.y);
      if (maxX - minX < 1e-4 || maxY - minY < 1e-4) return null;
      return [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ];
    }
    case 'circle': {
      if (entity.radius < 1e-4) return null;
      const pts: Point2D[] = [];
      const segs = 36;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push({
          x: entity.center.x + Math.cos(a) * entity.radius,
          y: entity.center.y + Math.sin(a) * entity.radius,
        });
      }
      return pts;
    }
    case 'ellipse': {
      if (entity.rx < 1e-4 || entity.ry < 1e-4) return null;
      const pts: Point2D[] = [];
      const segs = 36;
      const rot = ((entity.rotation || 0) * Math.PI) / 180;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const lx = Math.cos(a) * entity.rx;
        const ly = Math.sin(a) * entity.ry;
        pts.push({
          x: entity.center.x + lx * cosR - ly * sinR,
          y: entity.center.y + lx * sinR + ly * cosR,
        });
      }
      return pts;
    }
    case 'polygon': {
      if (entity.radius < 1e-4) return null;
      const sides = Math.max(3, entity.sides);
      const pts: Point2D[] = [];
      const rot = ((entity.rotation || 0) * Math.PI) / 180;
      for (let i = 0; i < sides; i++) {
        const a = rot + (i / sides) * Math.PI * 2;
        pts.push({
          x: entity.center.x + Math.cos(a) * entity.radius,
          y: entity.center.y + Math.sin(a) * entity.radius,
        });
      }
      return pts;
    }
    case 'polyline': {
      if (entity.points.length >= 3) {
        return entity.points.map((pt) => ({ ...pt }));
      }
      return null;
    }
    case 'spline': {
      if (entity.controlPoints.length >= 3) {
        return entity.controlPoints.map((pt) => ({ ...pt }));
      }
      return null;
    }
    case 'hatch': {
      if (entity.boundary.length >= 3) {
        return entity.boundary.map((pt) => ({ ...pt }));
      }
      return null;
    }
    default:
      return null;
  }
}

export function extractPathPointsFromEntity(entity: CadEntity): Point2D[] | null {
  switch (entity.type) {
    case 'line':
      return [{ ...entity.p1 }, { ...entity.p2 }];
    case 'polyline':
      if (entity.points.length >= 2) {
        return entity.closed ? [...entity.points, entity.points[0]] : entity.points.map((p) => ({ ...p }));
      }
      return null;
    case 'spline':
      if (entity.controlPoints.length >= 2) {
        return entity.closed
          ? [...entity.controlPoints, entity.controlPoints[0]]
          : entity.controlPoints.map((p) => ({ ...p }));
      }
      return null;
    case 'arc': {
      const pts: Point2D[] = [];
      const start = (entity.startAngle * Math.PI) / 180;
      let end = (entity.endAngle * Math.PI) / 180;
      if (end <= start) end += Math.PI * 2;
      const segs = 24;
      for (let i = 0; i <= segs; i++) {
        const a = start + (i / segs) * (end - start);
        pts.push({
          x: entity.center.x + Math.cos(a) * entity.radius,
          y: entity.center.y + Math.sin(a) * entity.radius,
        });
      }
      return pts;
    }
    default:
      return extractClosedProfileFromEntity(entity);
  }
}

function centerPoints2D(pts: Point2D[]): { center: Point2D; local: Point2D[] } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    center: { x: cx, y: cy },
    local: pts.map((p) => ({ x: p.x - cx, y: p.y - cy })),
  };
}

export function cadEntityToExtrudedSolid(
  entity: CadEntity,
  height: number,
  newId: string,
  elevation = 0,
  materialPreset: Cad3DMaterialPreset = 'layer_color'
): Solid3DEntity | null {
  if (entity.type === 'circle') {
    return {
      id: newId,
      name: `Extruded Circle`,
      primitiveType: 'cylinder',
      layerId: entity.layerId,
      color: entity.color || 'BYLAYER',
      materialPreset,
      position: { x: entity.center.x, y: entity.center.y, z: elevation },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      params: { radius: entity.radius, height: Math.max(0.2, Math.abs(height)), sides: 36, sourceEntityId: entity.id },
      visible: true,
      locked: false,
    };
  }
  const loop = extractClosedProfileFromEntity(entity);
  if (!loop) return null;
  const { center, local } = centerPoints2D(loop);
  return {
    id: newId,
    name: `Extrude (${entity.type})`,
    primitiveType: 'extrude',
    layerId: entity.layerId,
    color: entity.color || 'BYLAYER',
    materialPreset,
    position: { x: center.x, y: center.y, z: elevation },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: {
      profilePoints: local,
      height,
      sourceEntityId: entity.id,
    },
    visible: true,
    locked: false,
  };
}

export function cadEntityToRevolvedSolid(
  entity: CadEntity,
  newId: string,
  sweepAngleDeg = 360,
  revolveAxis: 'x' | 'y' = 'y'
): Solid3DEntity | null {
  const raw = extractPathPointsFromEntity(entity);
  if (!raw || raw.length < 2) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of raw) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const profile: Point2D[] = raw.map((p) =>
    revolveAxis === 'y'
      ? { x: Math.max(0.1, p.x - minX + 1), y: p.y - minY }
      : { x: Math.max(0.1, p.y - minY + 1), y: p.x - minX }
  );
  const axisWorldPos = revolveAxis === 'y' ? { x: minX - 1, y: minY, z: 0 } : { x: minX, y: minY - 1, z: 0 };
  return {
    id: newId,
    name: `Revolve (${entity.type})`,
    primitiveType: 'revolve',
    layerId: entity.layerId,
    color: entity.color || 'BYLAYER',
    materialPreset: 'layer_color',
    position: axisWorldPos,
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: {
      profilePoints: profile,
      sweepAngleDeg,
      revolveAxis,
      sourceEntityId: entity.id,
    },
    visible: true,
    locked: false,
  };
}

export function cadEntityToSweptSolid(
  entity: CadEntity,
  newId: string,
  tubeRadius = 2.5
): Solid3DEntity | null {
  const path = extractPathPointsFromEntity(entity);
  if (!path || path.length < 2) return null;
  const { center, local } = centerPoints2D(path);
  return {
    id: newId,
    name: `Sweep (${entity.type})`,
    primitiveType: 'sweep',
    layerId: entity.layerId,
    color: entity.color || 'BYLAYER',
    materialPreset: 'anodized_aluminum',
    position: { x: center.x, y: center.y, z: tubeRadius },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: {
      pathPoints: local.map((p) => ({ x: p.x, y: p.y, z: 0 })),
      tubeRadius,
      sourceEntityId: entity.id,
    },
    visible: true,
    locked: false,
  };
}

export function loftEntitiesToSolid(
  entities: CadEntity[],
  newId: string,
  levelStep = 18
): Solid3DEntity | null {
  const loops: Array<{ points: Point2D[]; center: Point2D; layerId: string; color: string }> = [];
  for (const ent of entities) {
    const loop = extractClosedProfileFromEntity(ent);
    if (loop && loop.length >= 3) {
      const { center } = centerPoints2D(loop);
      loops.push({ points: loop, center, layerId: ent.layerId, color: ent.color || 'BYLAYER' });
    }
  }
  if (loops.length < 2) return null;
  const baseCenter = loops[0].center;
  const stations = loops.map((l, idx) => ({
    z: idx * levelStep,
    points: l.points.map((p) => ({ x: p.x - baseCenter.x, y: p.y - baseCenter.y })),
  }));
  return {
    id: newId,
    name: `Loft (${loops.length} profiles)`,
    primitiveType: 'loft',
    layerId: loops[0].layerId,
    color: loops[0].color,
    materialPreset: 'layer_color',
    position: { x: baseCenter.x, y: baseCenter.y, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: { loftProfiles: stations },
    visible: true,
    locked: false,
  };
}

/**
 * Automatically generates 3D architectural walls, structural columns, and floor slabs
 * directly from existing 2D entities in the DrawingDocument.
 */
export function generate3dBuildingFrom2dPlan(
  doc: DrawingDocument,
  wallHeight = 3000,
  wallThickness = 200
): Solid3DEntity[] {
  const generated: Solid3DEntity[] = [];
  let seq = 1;
  const layerMap = new Map(doc.layers.map((l) => [l.id, l.name.toUpperCase()]));

  // Estimate scale from document bounds so architectural mm vs architectural m vs small drawings look proportional
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const ent of doc.entities) {
    if (ent.type === 'line') {
      minX = Math.min(minX, ent.p1.x, ent.p2.x);
      maxX = Math.max(maxX, ent.p1.x, ent.p2.x);
      minY = Math.min(minY, ent.p1.y, ent.p2.y);
      maxY = Math.max(maxY, ent.p1.y, ent.p2.y);
    } else if (ent.type === 'rect') {
      minX = Math.min(minX, ent.p1.x, ent.p2.x);
      maxX = Math.max(maxX, ent.p1.x, ent.p2.x);
      minY = Math.min(minY, ent.p1.y, ent.p2.y);
      maxY = Math.max(maxY, ent.p1.y, ent.p2.y);
    } else if (ent.type === 'circle') {
      minX = Math.min(minX, ent.center.x - ent.radius);
      maxX = Math.max(maxX, ent.center.x + ent.radius);
      minY = Math.min(minY, ent.center.y - ent.radius);
      maxY = Math.max(maxY, ent.center.y + ent.radius);
    }
  }
  const span = Number.isFinite(minX) ? Math.max(maxX - minX, maxY - minY) : 100;
  const autoHeight = span > 500 ? wallHeight : Math.max(12, span * 0.28);
  const autoWallThick = span > 500 ? wallThickness : Math.max(1.2, span * 0.025);

  const addWallSegment = (
    p1: Point2D,
    p2: Point2D,
    thick: number,
    height: number,
    layerId: string,
    color: string,
    preset: Cad3DMaterialPreset,
    label: string
  ) => {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) return;
    const angDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    generated.push({
      id: `3d_plan_${seq++}`,
      name: label,
      primitiveType: 'box',
      layerId,
      color,
      materialPreset: preset,
      position: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, z: 0 },
      rotation: { x: 0, y: 0, z: angDeg },
      scale: { x: 1, y: 1, z: 1 },
      params: { width: len + thick * 0.5, depth: thick, height },
      visible: true,
      locked: false,
    });
  };

  for (const ent of doc.entities) {
    const layerName = layerMap.get(ent.layerId) || '';
    const isDimOrText =
      ent.type === 'dimension' ||
      ent.type === 'leader' ||
      ent.type === 'text' ||
      ent.type === 'mtext' ||
      ent.type === 'attdef' ||
      ent.type === 'table' ||
      ent.type === 'point' ||
      layerName.includes('DIM') ||
      layerName.includes('TEXT') ||
      layerName.includes('GRID');
    if (isDimOrText) continue;

    if (ent.type === 'mline') {
      for (let i = 0; i < ent.points.length - 1; i++) {
        addWallSegment(
          ent.points[i],
          ent.points[i + 1],
          Math.max(autoWallThick, ent.offset || autoWallThick),
          autoHeight,
          ent.layerId,
          ent.color || 'BYLAYER',
          'architectural_concrete',
          `Wall Segment ${seq}`
        );
      }
      continue;
    }

    if (ent.type === 'line' && (layerName.includes('WALL') || layerName.includes('ARCH') || layerName === '0')) {
      addWallSegment(
        ent.p1,
        ent.p2,
        autoWallThick,
        autoHeight,
        ent.layerId,
        ent.color || 'BYLAYER',
        layerName.includes('GLAZ') || layerName.includes('WIN') ? 'tempered_glass' : 'architectural_concrete',
        `3D Wall ${seq}`
      );
      continue;
    }

    if (ent.type === 'circle') {
      const col = cadEntityToExtrudedSolid(
        ent,
        autoHeight,
        `3d_plan_${seq++}`,
        0,
        layerName.includes('STEEL') ? 'brushed_steel' : 'architectural_concrete'
      );
      if (col) {
        col.name = layerName.includes('COL') ? `Column ${seq}` : `Cylinder ${seq}`;
        generated.push(col);
      }
      continue;
    }

    if (ent.type === 'rect' || ent.type === 'polygon' || (ent.type === 'polyline' && ent.closed)) {
      const isCol = layerName.includes('COL') || layerName.includes('S-');
      const isGlass = layerName.includes('WIN') || layerName.includes('GLAZ') || layerName.includes('DOOR');
      const h = isGlass ? autoHeight * 0.72 : isCol ? autoHeight : autoHeight * 0.85;
      const zElev = isGlass ? autoHeight * 0.2 : 0;
      const solid = cadEntityToExtrudedSolid(
        ent,
        h,
        `3d_plan_${seq++}`,
        zElev,
        isGlass ? 'tempered_glass' : isCol ? 'brushed_steel' : 'matte_plaster'
      );
      if (solid) {
        solid.name = isCol ? `Structural Column ${seq}` : isGlass ? `Glazing ${seq}` : `3D Volume ${seq}`;
        generated.push(solid);
      }
    }
  }

  return generated;
}

/**
 * Performs Boolean CSG (union, subtract, intersect) over ordered 3D solids in world space.
 * The result is placed at the bottom-center of the combined mesh so gizmos stay centered.
 */
export function performBooleanCsgOnSolids(
  operation: 'union' | 'subtract' | 'intersect',
  solids: Solid3DEntity[],
  newId: string
): Solid3DEntity | null {
  if (solids.length < 2) return null;

  const worldGeos: THREE.BufferGeometry[] = [];
  for (const s of solids) {
    const localGeo = buildSolidBufferGeometry(s);
    const mat = getSolidThreeMatrix(s);
    localGeo.applyMatrix4(mat);
    worldGeos.push(localGeo);
  }

  let acc = worldGeos[0];
  try {
    for (let i = 1; i < worldGeos.length; i++) {
      const next =
        operation === 'union'
          ? unionGeometries(acc, worldGeos[i])
          : operation === 'subtract'
            ? subtractGeometries(acc, worldGeos[i])
            : intersectGeometries(acc, worldGeos[i]);
      if (acc !== worldGeos[0]) acc.dispose();
      acc = next;
    }
  } finally {
    for (let i = 0; i < worldGeos.length; i++) {
      if (worldGeos[i] !== acc) worldGeos[i].dispose();
    }
  }

  const posAttr = acc.getAttribute('position');
  if (!posAttr || posAttr.count < 3) {
    acc.dispose();
    return null;
  }

  acc.computeBoundingBox();
  const bb = acc.boundingBox!;
  const centerX = (bb.min.x + bb.max.x) / 2;
  const centerZ = (bb.min.z + bb.max.z) / 2;
  const minY = bb.min.y;
  acc.translate(-centerX, -minY, -centerZ);
  acc.computeVertexNormals();
  acc.computeBoundingBox();
  acc.computeBoundingSphere();

  const serialized = serializeBufferGeometry(acc);
  acc.dispose();

  const base = solids[0];
  const opLabel = operation === 'union' ? 'Union' : operation === 'subtract' ? 'Subtract' : 'Intersect';

  return {
    id: newId,
    name: `${opLabel} (${solids.length} solids)`,
    primitiveType: 'csg_mesh',
    layerId: base.layerId,
    color: base.color,
    materialPreset: base.materialPreset,
    position: threeToCadPos(new THREE.Vector3(centerX, minY, centerZ)),
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: {},
    csgMesh: serialized,
    transparency: base.transparency,
    visible: true,
    locked: false,
  };
}

export interface Solid3DGeometricMetrics {
  triangleCount: number;
  vertexCount: number;
  widthX: number;
  depthY: number;
  heightZ: number;
  volume: number;
  surfaceArea: number;
  cadMin: Point3D;
  cadMax: Point3D;
}

export function computeSolidGeometricMetrics(solid: Solid3DEntity): Solid3DGeometricMetrics {
  const local = buildSolidBufferGeometry(solid);
  const geo = local.index ? local.toNonIndexed() : local;
  geo.applyMatrix4(getSolidThreeMatrix(solid));
  geo.computeBoundingBox();
  const bb = geo.boundingBox || new THREE.Box3();
  const posAttr = geo.getAttribute('position');

  let signedVolume = 0;
  let surfaceArea = 0;
  const count = posAttr ? posAttr.count : 0;

  for (let i = 0; i + 2 < count; i += 3) {
    _vA.fromBufferAttribute(posAttr, i);
    _vB.fromBufferAttribute(posAttr, i + 1);
    _vC.fromBufferAttribute(posAttr, i + 2);
    _ab.subVectors(_vB, _vA);
    _ac.subVectors(_vC, _vA);
    _cross.crossVectors(_ab, _ac);
    surfaceArea += _cross.length() * 0.5;
    signedVolume += _vA.dot(_vB.clone().cross(_vC)) / 6;
  }

  const cadMin = threeToCadPos(new THREE.Vector3(bb.min.x, bb.min.y, bb.max.z));
  const cadMax = threeToCadPos(new THREE.Vector3(bb.max.x, bb.max.y, bb.min.z));

  if (geo !== local) geo.dispose();
  local.dispose();

  return {
    triangleCount: Math.floor(count / 3),
    vertexCount: count,
    widthX: Math.max(0, bb.max.x - bb.min.x),
    depthY: Math.max(0, bb.max.z - bb.min.z),
    heightZ: Math.max(0, bb.max.y - bb.min.y),
    volume: Math.abs(signedVolume),
    surfaceArea,
    cadMin,
    cadMax,
  };
}

/**
 * Exports visible 3D solids to ASCII .STL (CAD Z-up WCS coordinates).
 */
export function exportSolidsToStl(solids: Solid3DEntity[], solidName = 'cad_master_model'): string {
  const lines: string[] = [`solid ${solidName.replace(/\s+/g, '_')}`];

  for (const s of solids) {
    if (s.visible === false) continue;
    const local = buildSolidBufferGeometry(s);
    const geo = local.index ? local.toNonIndexed() : local;
    geo.applyMatrix4(getSolidThreeMatrix(s));
    const posAttr = geo.getAttribute('position');
    if (posAttr) {
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        _vA.fromBufferAttribute(posAttr, i);
        _vB.fromBufferAttribute(posAttr, i + 1);
        _vC.fromBufferAttribute(posAttr, i + 2);
        const ca = threeToCadPos(_vA);
        const cb = threeToCadPos(_vB);
        const cc = threeToCadPos(_vC);
        const ux = cb.x - ca.x;
        const uy = cb.y - ca.y;
        const uz = cb.z - ca.z;
        const vx = cc.x - ca.x;
        const vy = cc.y - ca.y;
        const vz = cc.z - ca.z;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
        lines.push(`  facet normal ${nx.toFixed(6)} ${ny.toFixed(6)} ${nz.toFixed(6)}`);
        lines.push('    outer loop');
        lines.push(`      vertex ${ca.x.toFixed(6)} ${ca.y.toFixed(6)} ${ca.z.toFixed(6)}`);
        lines.push(`      vertex ${cb.x.toFixed(6)} ${cb.y.toFixed(6)} ${cb.z.toFixed(6)}`);
        lines.push(`      vertex ${cc.x.toFixed(6)} ${cc.y.toFixed(6)} ${cc.z.toFixed(6)}`);
        lines.push('    endloop');
        lines.push('  endfacet');
      }
    }
    if (geo !== local) geo.dispose();
    local.dispose();
  }

  lines.push(`endsolid ${solidName.replace(/\s+/g, '_')}`);
  return lines.join('\n');
}

/**
 * Exports visible 3D solids to Wavefront .OBJ (CAD Z-up WCS coordinates).
 */
export function exportSolidsToObj(solids: Solid3DEntity[]): string {
  const lines: string[] = ['# CAD MASTER 3D Wavefront OBJ Export'];
  let vertexOffset = 1;

  for (const s of solids) {
    if (s.visible === false) continue;
    lines.push(`o ${s.name.replace(/\s+/g, '_')}_${s.id}`);
    const local = buildSolidBufferGeometry(s);
    const geo = local.index ? local.toNonIndexed() : local;
    geo.applyMatrix4(getSolidThreeMatrix(s));
    const posAttr = geo.getAttribute('position');
    if (posAttr) {
      for (let i = 0; i < posAttr.count; i++) {
        _vA.fromBufferAttribute(posAttr, i);
        const cp = threeToCadPos(_vA);
        lines.push(`v ${cp.x.toFixed(6)} ${cp.y.toFixed(6)} ${cp.z.toFixed(6)}`);
      }
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        const a = vertexOffset + i;
        const b = vertexOffset + i + 1;
        const c = vertexOffset + i + 2;
        lines.push(`f ${a} ${b} ${c}`);
      }
      vertexOffset += posAttr.count;
    }
    if (geo !== local) geo.dispose();
    local.dispose();
  }

  return lines.join('\n');
}

/**
 * Exports 3D solids into DXF 3DFACE entities for interoperability inside .dxf exports.
 */
export function exportSolidsToDxf3DFace(solids: Solid3DEntity[], layerLookup: Map<string, string>): string {
  const out: string[] = [];
  for (const s of solids) {
    if (s.visible === false) continue;
    const layerName = layerLookup.get(s.layerId) || '0';
    const local = buildSolidBufferGeometry(s);
    const geo = local.index ? local.toNonIndexed() : local;
    geo.applyMatrix4(getSolidThreeMatrix(s));
    const posAttr = geo.getAttribute('position');
    if (posAttr) {
      for (let i = 0; i + 2 < posAttr.count; i += 3) {
        _vA.fromBufferAttribute(posAttr, i);
        _vB.fromBufferAttribute(posAttr, i + 1);
        _vC.fromBufferAttribute(posAttr, i + 2);
        const ca = threeToCadPos(_vA);
        const cb = threeToCadPos(_vB);
        const cc = threeToCadPos(_vC);
        out.push(
          '0', '3DFACE',
          '8', layerName,
          '10', ca.x.toFixed(4), '20', ca.y.toFixed(4), '30', ca.z.toFixed(4),
          '11', cb.x.toFixed(4), '21', cb.y.toFixed(4), '31', cb.z.toFixed(4),
          '12', cc.x.toFixed(4), '22', cc.y.toFixed(4), '32', cc.z.toFixed(4),
          '13', cc.x.toFixed(4), '23', cc.y.toFixed(4), '33', cc.z.toFixed(4)
        );
      }
    }
    if (geo !== local) geo.dispose();
    local.dispose();
  }
  return out.join('\n');
}

// Keep unused matrix helpers referenced cleanly so tsc never flags them
export function _getReusableMat4(): THREE.Matrix4 {
  return _mat4;
}
