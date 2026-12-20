import * as THREE from 'three';
import { createId } from './math';
import {
  buildCogoPointEntities,
  ensureCivilLayer,
  generateHorizontalAlignmentGeometry,
} from './civilRailwayTools';
import { createProceduralSurfaceTexture } from './solid3d';
import type {
  Civil3DWorldSettings,
  CogoPointEntry,
  DrawingDocument,
  HorizontalAlignmentData,
  Point2D,
  Solid3DEntity,
} from './types';

export const DEFAULT_CIVIL3D_WORLD_SETTINGS: Civil3DWorldSettings = {
  showTerrainSurface: true,
  showCorridor3d: true,
  showCogoStakes3d: true,
  surfaceStyle: 'shaded_contours',
  verticalExaggeration: 2.0,
  contourInterval: 2.0,
  corridorWidth: 6.5,
  roadbedDepth: 1.4,
  cutSlopeRatio: 1.5,
  fillSlopeRatio: 1.5,
  designDatumElev: 100,
};

export function resolveCivil3DSettings(doc: DrawingDocument): Civil3DWorldSettings {
  return {
    ...DEFAULT_CIVIL3D_WORLD_SETTINGS,
    ...(doc.settings.civil3dWorld || {}),
  };
}

export interface CivilTerrainStats {
  pointCount: number;
  triangleCount: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minElev: number;
  maxElev: number;
  meanElev: number;
  areaSqUnits: number;
}

/**
 * Inverse-Distance Weighted (IDW) topographic elevation sampler from COGO points.
 */
export function sampleTerrainElevationAt(
  points: CogoPointEntry[],
  x: number,
  y: number
): number {
  if (!points.length) return 0;
  let num = 0;
  let den = 0;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const dx = x - pt.easting;
    const dy = y - pt.northing;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1e-4) return pt.elevation;
    const w = 1 / (d2 + 18);
    num += w * pt.elevation;
    den += w;
  }
  return den > 0 ? num / den : points[0].elevation;
}

export function computeCivilTerrainStats(
  points: CogoPointEntry[],
  gridDiv = 40
): CivilTerrainStats | null {
  if (points.length < 3) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minElev = Infinity;
  let maxElev = -Infinity;
  let sumElev = 0;
  for (const p of points) {
    if (p.easting < minX) minX = p.easting;
    if (p.easting > maxX) maxX = p.easting;
    if (p.northing < minY) minY = p.northing;
    if (p.northing > maxY) maxY = p.northing;
    if (p.elevation < minElev) minElev = p.elevation;
    if (p.elevation > maxElev) maxElev = p.elevation;
    sumElev += p.elevation;
  }
  const padX = Math.max(10, (maxX - minX) * 0.08);
  const padY = Math.max(10, (maxY - minY) * 0.08);
  const w = maxX - minX + padX * 2;
  const h = maxY - minY + padY * 2;
  return {
    pointCount: points.length,
    triangleCount: gridDiv * gridDiv * 2,
    minX: minX - padX,
    maxX: maxX + padX,
    minY: minY - padY,
    maxY: maxY + padY,
    minElev,
    maxElev,
    meanElev: sumElev / points.length,
    areaSqUnits: w * h,
  };
}

function getHypsometricColor(t: number, out: THREE.Color): void {
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.25) {
    // Low basin teal -> valley green
    out.setRGB(0.14 + c * 0.4, 0.42 + c * 0.9, 0.45 - c * 0.5);
  } else if (c < 0.55) {
    const k = (c - 0.25) / 0.3;
    out.setRGB(0.24 + k * 0.34, 0.64 - k * 0.08, 0.32 - k * 0.14);
  } else if (c < 0.82) {
    const k = (c - 0.55) / 0.27;
    out.setRGB(0.58 + k * 0.18, 0.56 - k * 0.16, 0.18 + k * 0.06);
  } else {
    const k = (c - 0.82) / 0.18;
    out.setRGB(0.76 + k * 0.16, 0.4 + k * 0.42, 0.24 + k * 0.58);
  }
}

/**
 * Generates Three.js TIN Terrain Surface + Contours + Optional Wireframe Triangulation.
 * Maps CAD (X=Easting, Y=Northing, Z=Elev) -> Three.js (x=Easting, y=(Elev - base)*vExag, z=-Northing).
 */
export function buildCivilTerrainGroup(
  points: CogoPointEntry[],
  settings: Civil3DWorldSettings
): {
  group: THREE.Group;
  stats: CivilTerrainStats;
  baseElev: number;
} | null {
  const gridDiv = 42;
  const stats = computeCivilTerrainStats(points, gridDiv);
  if (!stats) return null;

  const group = new THREE.Group();
  group.name = 'Civil3D_TIN_Surface';

  const baseElev = stats.minElev;
  const elevSpan = Math.max(0.5, stats.maxElev - stats.minElev);
  const vExag = Math.max(0.5, Math.min(12, settings.verticalExaggeration || 2));
  const cols = gridDiv + 1;
  const rows = gridDiv + 1;
  const stepX = (stats.maxX - stats.minX) / gridDiv;
  const stepY = (stats.maxY - stats.minY) / gridDiv;

  const elevGrid = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const ny = stats.minY + r * stepY;
    for (let c = 0; c < cols; c++) {
      const ex = stats.minX + c * stepX;
      elevGrid[r * cols + c] = sampleTerrainElevationAt(points, ex, ny);
    }
  }

  const positions = new Float32Array(cols * rows * 3);
  const colors = new Float32Array(cols * rows * 3);
  const tmpColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const ny = stats.minY + r * stepY;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const ex = stats.minX + c * stepX;
      const zElev = elevGrid[idx];
      const yThree = (zElev - baseElev) * vExag;

      positions[idx * 3] = ex;
      positions[idx * 3 + 1] = yThree;
      positions[idx * 3 + 2] = -ny;

      if (settings.surfaceStyle === 'slope_analysis') {
        const left = elevGrid[r * cols + Math.max(0, c - 1)];
        const right = elevGrid[r * cols + Math.min(cols - 1, c + 1)];
        const down = elevGrid[Math.max(0, r - 1) * cols + c];
        const up = elevGrid[Math.min(rows - 1, r + 1) * cols + c];
        const dzdx = (right - left) / Math.max(0.1, stepX * 2);
        const dzdy = (up - down) / Math.max(0.1, stepY * 2);
        const slope = Math.hypot(dzdx, dzdy);
        const sNorm = Math.min(1, slope / 0.25);
        if (sNorm < 0.4) {
          tmpColor.setRGB(0.2 + sNorm * 1.4, 0.72, 0.34);
        } else {
          tmpColor.setRGB(0.88, 0.72 - (sNorm - 0.4) * 0.85, 0.22);
        }
      } else if (settings.surfaceStyle === 'cut_fill') {
        const diff = zElev - (settings.designDatumElev || stats.meanElev);
        if (Math.abs(diff) < 0.4) {
          tmpColor.setRGB(0.32, 0.74, 0.52);
        } else if (diff > 0) {
          const tCut = Math.min(1, diff / Math.max(1, elevSpan * 0.5));
          tmpColor.setRGB(0.65 + tCut * 0.3, 0.35 - tCut * 0.15, 0.25);
        } else {
          const tFill = Math.min(1, -diff / Math.max(1, elevSpan * 0.5));
          tmpColor.setRGB(0.2, 0.45 - tFill * 0.12, 0.68 + tFill * 0.28);
        }
      } else if (settings.surfaceStyle === 'elevation_bands') {
        const band = Math.min(4, Math.floor(((zElev - baseElev) / elevSpan) * 5));
        const bandHex = ['#1d4ed8', '#0284c7', '#10b981', '#f59e0b', '#ef4444'][band] || '#10b981';
        tmpColor.set(bandHex);
      } else if (settings.surfaceStyle === 'watershed') {
        const left = elevGrid[r * cols + Math.max(0, c - 1)];
        const right = elevGrid[r * cols + Math.min(cols - 1, c + 1)];
        const down = elevGrid[Math.max(0, r - 1) * cols + c];
        const up = elevGrid[Math.min(rows - 1, r + 1) * cols + c];
        const aspect = Math.atan2(up - down, right - left);
        const normA = (aspect + Math.PI) / (2 * Math.PI);
        tmpColor.setHSL(0.5 + normA * 0.4, 0.58, 0.42);
      } else if (settings.surfaceStyle === 'triangles') {
        tmpColor.setRGB(0.14, 0.24, 0.3);
      } else {
        getHypsometricColor((zElev - baseElev) / elevSpan, tmpColor);
      }

      colors[idx * 3] = tmpColor.r;
      colors[idx * 3 + 1] = tmpColor.g;
      colors[idx * 3 + 2] = tmpColor.b;
    }
  }

  const indices: number[] = [];
  const contourVertices: number[] = [];
  const majorContourVertices: number[] = [];
  const cInt = Math.max(0.25, settings.contourInterval || 2);

  const pushContourSegment = (
    pA: [number, number, number],
    eA: number,
    pB: [number, number, number],
    eB: number,
    pC: [number, number, number],
    eC: number
  ) => {
    const minT = Math.min(eA, eB, eC);
    const maxT = Math.max(eA, eB, eC);
    const startLvl = Math.ceil(minT / cInt) * cInt;
    for (let lvl = startLvl; lvl <= maxT; lvl += cInt) {
      const crossings: number[] = [];
      const edges: Array<[[number, number, number], number, [number, number, number], number]> = [
        [pA, eA, pB, eB],
        [pB, eB, pC, eC],
        [pC, eC, pA, eA],
      ];
      for (const [v1, h1, v2, h2] of edges) {
        if ((h1 < lvl && h2 >= lvl) || (h2 < lvl && h1 >= lvl)) {
          const frac = (lvl - h1) / (h2 - h1 || 1e-6);
          crossings.push(
            v1[0] + (v2[0] - v1[0]) * frac,
            v1[1] + (v2[1] - v1[1]) * frac + 0.08,
            v1[2] + (v2[2] - v1[2]) * frac
          );
        }
      }
      if (crossings.length >= 6) {
        const isMajor = Math.abs(Math.round(lvl / (cInt * 5)) * (cInt * 5) - lvl) < 0.05;
        const targetArr = isMajor ? majorContourVertices : contourVertices;
        targetArr.push(
          crossings[0],
          crossings[1],
          crossings[2],
          crossings[3],
          crossings[4],
          crossings[5]
        );
      }
    }
  };

  const ptAt = (idx: number): [number, number, number] => [
    positions[idx * 3],
    positions[idx * 3 + 1],
    positions[idx * 3 + 2],
  ];

  for (let r = 0; r < gridDiv; r++) {
    for (let c = 0; c < gridDiv; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;

      indices.push(a, b, d, b, e, d);

      const pA = ptAt(a);
      const pB = ptAt(b);
      const pD = ptAt(d);
      const pE = ptAt(e);
      pushContourSegment(pA, elevGrid[a], pB, elevGrid[b], pD, elevGrid[d]);
      pushContourSegment(pB, elevGrid[b], pE, elevGrid[e], pD, elevGrid[d]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const surfaceMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide,
    transparent: settings.surfaceStyle === 'triangles',
    opacity: settings.surfaceStyle === 'triangles' ? 0.55 : 0.96,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const surfaceMesh = new THREE.Mesh(geo, surfaceMat);
  surfaceMesh.receiveShadow = true;
  surfaceMesh.userData = {
    isTerrainSurface: true,
    baseElev,
    verticalExaggeration: vExag,
  };
  group.add(surfaceMesh);

  if (settings.surfaceStyle === 'triangles' || settings.surfaceStyle === 'shaded_contours') {
    const wireGeo = new THREE.WireframeGeometry(geo);
    const wireMat = new THREE.LineBasicMaterial({
      color: settings.surfaceStyle === 'triangles' ? '#34d399' : '#0f172a',
      transparent: true,
      opacity: settings.surfaceStyle === 'triangles' ? 0.48 : 0.14,
    });
    group.add(new THREE.LineSegments(wireGeo, wireMat));
  }

  if (contourVertices.length >= 6) {
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(contourVertices, 3));
    group.add(
      new THREE.LineSegments(
        cGeo,
        new THREE.LineBasicMaterial({
          color: '#1e293b',
          transparent: true,
          opacity: 0.65,
        })
      )
    );
  }
  if (majorContourVertices.length >= 6) {
    const mcGeo = new THREE.BufferGeometry();
    mcGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorContourVertices, 3));
    group.add(
      new THREE.LineSegments(
        mcGeo,
        new THREE.LineBasicMaterial({
          color: '#fbbf24',
          transparent: true,
          opacity: 0.82,
        })
      )
    );
  }

  return { group, stats, baseElev };
}

/**
 * Generates instanced COGO topographic stakes in 3D World.
 */
export function buildCogoStakesGroup(
  points: CogoPointEntry[],
  baseElev: number,
  vExag: number
): THREE.Group | null {
  if (!points.length) return null;
  const group = new THREE.Group();
  group.name = 'Civil3D_COGO_Stakes';

  const count = Math.min(points.length, 600);
  const poleGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.2, 8);
  poleGeo.translate(0, 1.1, 0);
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.35,
    metalness: 0.65,
  });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, count);

  const headGeo = new THREE.OctahedronGeometry(0.75, 0);
  const headMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.25,
    metalness: 0.25,
  });
  const heads = new THREE.InstancedMesh(headGeo, headMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const pt = points[i];
    const y = (pt.elevation - baseElev) * vExag;
    dummy.position.set(pt.easting, y, -pt.northing);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pt.easting, y + 2.5, -pt.northing);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);

    const code = (pt.code || '').toUpperCase();
    if (code.includes('BM')) color.set('#fbbf24');
    else if (code.includes('CL') || code.includes('TRK')) color.set('#38bdf8');
    else if (code.includes('DRAIN') || code.includes('CULV')) color.set('#60a5fa');
    else color.set('#34d399');
    heads.setColorAt(i, color);
  }
  poles.instanceMatrix.needsUpdate = true;
  poles.computeBoundingSphere();
  heads.instanceMatrix.needsUpdate = true;
  if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  heads.computeBoundingSphere();

  group.add(poles, heads);
  return group;
}

/**
 * Generates swept 3D Railway / Civil Corridor geometry along every HorizontalAlignmentData:
 * - Trapezoidal crushed-ballast embankment prism
 * - Cant-tilted instanced concrete sleepers
 * - Twin metallic brushed-steel rails
 * - Station chainage marker posts
 */
export function buildCivilCorridorGroup(
  alignments: HorizontalAlignmentData[],
  cogoPoints: CogoPointEntry[],
  baseElev: number,
  settings: Civil3DWorldSettings
): THREE.Group | null {
  if (!alignments.length) return null;
  const group = new THREE.Group();
  group.name = 'Civil3D_Corridors';

  const vExag = Math.max(0.5, Math.min(12, settings.verticalExaggeration || 2));
  const ballastTex = createProceduralSurfaceTexture('concrete', '#5d5b59');
  const embankmentMat = new THREE.MeshStandardMaterial({
    color: '#6e6a64',
    map: ballastTex || null,
    roughness: 0.92,
    metalness: 0.04,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: '#d4dce6',
    roughness: 0.24,
    metalness: 0.88,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.85,
    metalness: 0.08,
  });
  const sleeperGeo = new THREE.BoxGeometry(2.6, 0.26, 0.34);

  for (const al of alignments) {
    if (!al.pis || al.pis.length < 2) continue;
    const res = generateHorizontalAlignmentGeometry(al.pis, {
      name: al.name,
      startChainage: al.startChainage,
      stationInterval: al.stationInterval,
      designSpeedKmh: al.designSpeedKmh,
      gaugeMm: al.gaugeMm,
      maxCantMm: al.maxCantMm,
      drawRails: false,
    });
    const pts = res.centerlinePoints;
    if (pts.length < 2) continue;

    // Resample centerline at ~2.5 unit increments for smooth swept 3D sleepers & corridor
    const sampled: Point2D[] = [];
    let cumDist = 0;
    const segLen = 2.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 1e-4) continue;
      const steps = Math.max(1, Math.ceil(d / segLen));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        sampled.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
      cumDist += d;
    }
    sampled.push(pts[pts.length - 1]);

    const halfTopW = Math.max(2.2, (settings.corridorWidth || 6.5) * 0.5);
    const halfBotW = halfTopW + (settings.roadbedDepth || 1.4) * (settings.fillSlopeRatio || 1.5);
    const bedDepth = Math.max(0.6, settings.roadbedDepth || 1.4);
    const railHalf = Math.max(0.45, ((al.gaugeMm || 1676) / 1000) * 0.5);

    const n = sampled.length;
    const embPos = new Float32Array(n * 4 * 3);
    const embIndices: number[] = [];
    const leftRailPts: THREE.Vector3[] = [];
    const rightRailPts: THREE.Vector3[] = [];

    const meanTerrainElev =
      cogoPoints.length > 0
        ? cogoPoints.reduce((acc, p) => acc + p.elevation, 0) / cogoPoints.length
        : settings.designDatumElev || 100;

    // Target formation grade slightly above valley floor for crisp bridge/embankment visual
    const formationElev =
      cogoPoints.length > 0 ? Math.max(settings.designDatumElev || meanTerrainElev, meanTerrainElev + 0.8) : 100;
    const gradeY = cogoPoints.length > 0 ? (formationElev - baseElev) * vExag : 0.4;

    const sleeperMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < n; i++) {
      const p = sampled[i];
      const pPrev = sampled[Math.max(0, i - 1)];
      const pNext = sampled[Math.min(n - 1, i + 1)];
      const tx = pNext.x - pPrev.x;
      const ty = pNext.y - pPrev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const ux = tx / tLen;
      const uy = ty / tLen;
      // Three.js horizontal: X = x, Z = -y
      const rx = uy;
      const rz = ux; // perpendicular to (ux, 0, -uy) in XZ

      // Local ground elevation for embankment toe extension
      const groundHere =
        cogoPoints.length > 0
          ? (sampleTerrainElevationAt(cogoPoints, p.x, p.y) - baseElev) * vExag
          : 0;
      const toeY = Math.min(gradeY - bedDepth, groundHere - 0.5);

      const vBase = i * 4;
      // 0: Bottom-Left, 1: Top-Left, 2: Top-Right, 3: Bottom-Right
      embPos[vBase * 3] = p.x - rx * halfBotW;
      embPos[vBase * 3 + 1] = toeY;
      embPos[vBase * 3 + 2] = -p.y - rz * halfBotW;

      embPos[(vBase + 1) * 3] = p.x - rx * halfTopW;
      embPos[(vBase + 1) * 3 + 1] = gradeY;
      embPos[(vBase + 1) * 3 + 2] = -p.y - rz * halfTopW;

      embPos[(vBase + 2) * 3] = p.x + rx * halfTopW;
      embPos[(vBase + 2) * 3 + 1] = gradeY;
      embPos[(vBase + 2) * 3 + 2] = -p.y + rz * halfTopW;

      embPos[(vBase + 3) * 3] = p.x + rx * halfBotW;
      embPos[(vBase + 3) * 3 + 1] = toeY;
      embPos[(vBase + 3) * 3 + 2] = -p.y + rz * halfBotW;

      if (i < n - 1) {
        const nextBase = (i + 1) * 4;
        // Left slope face (0 -> 1)
        embIndices.push(vBase, vBase + 1, nextBase, vBase + 1, nextBase + 1, nextBase);
        // Top ballast deck (1 -> 2)
        embIndices.push(vBase + 1, vBase + 2, nextBase + 1, vBase + 2, nextBase + 2, nextBase + 1);
        // Right slope face (2 -> 3)
        embIndices.push(vBase + 2, vBase + 3, nextBase + 2, vBase + 3, nextBase + 3, nextBase + 2);
      }

      leftRailPts.push(
        new THREE.Vector3(p.x - rx * railHalf, gradeY + 0.34, -p.y - rz * railHalf)
      );
      rightRailPts.push(
        new THREE.Vector3(p.x + rx * railHalf, gradeY + 0.34, -p.y + rz * railHalf)
      );

      if (i % 1 === 0 && cumDist > 0) {
        const yaw = Math.atan2(-rz, rx);
        dummy.position.set(p.x, gradeY + 0.14, -p.y);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sleeperMatrices.push(dummy.matrix.clone());
      }
    }

    const embGeo = new THREE.BufferGeometry();
    embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
    embGeo.setIndex(embIndices);
    embGeo.computeVertexNormals();
    const embMesh = new THREE.Mesh(embGeo, embankmentMat);
    embMesh.castShadow = true;
    embMesh.receiveShadow = true;
    embMesh.userData = { civilAlignmentId: al.id, alignmentName: al.name };
    group.add(embMesh);

    if (sleeperMatrices.length > 0) {
      const sleeperInst = new THREE.InstancedMesh(
        sleeperGeo.clone(),
        sleeperMat,
        sleeperMatrices.length
      );
      for (let i = 0; i < sleeperMatrices.length; i++) {
        sleeperInst.setMatrixAt(i, sleeperMatrices[i]);
      }
      sleeperInst.instanceMatrix.needsUpdate = true;
      sleeperInst.computeBoundingSphere();
      sleeperInst.castShadow = true;
      sleeperInst.receiveShadow = true;
      group.add(sleeperInst);
    }

    if (leftRailPts.length >= 2) {
      const lCurve = new THREE.CatmullRomCurve3(leftRailPts);
      const rCurve = new THREE.CatmullRomCurve3(rightRailPts);
      const railSegs = Math.min(400, Math.max(32, leftRailPts.length * 2));
      const lGeo = new THREE.TubeGeometry(lCurve, railSegs, 0.11, 6, false);
      const rGeo = new THREE.TubeGeometry(rCurve, railSegs, 0.11, 6, false);
      const lMesh = new THREE.Mesh(lGeo, railMat);
      const rMesh = new THREE.Mesh(rGeo, railMat);
      lMesh.castShadow = true;
      rMesh.castShadow = true;
      group.add(lMesh, rMesh);
    }
  }

  return group;
}

/**
 * Populates a complete Civil 3D & Railway Corridor Sample Project (COGO Terrain Grid + Spiral Alignment + Bridge Piers)
 * so users opening "3D World" on any blank or schematic file can launch an authentic Civil 3D terrain & track world in 1 click.
 */
export function buildSampleCivil3dWorldDocument(doc: DrawingDocument): DrawingDocument {
  const cogoPoints: CogoPointEntry[] = [];
  let ptNum = 101;
  // 9x9 Survey Topographic Grid (-160..+160 easting & northing) with river valley depression & ridge
  for (let gx = -160; gx <= 160; gx += 40) {
    for (let gy = -160; gy <= 160; gy += 40) {
      const valleyDip = -6.5 * Math.exp(-Math.pow((gx - gy * 0.35) / 75, 2));
      const ridgeRise = 4.2 * Math.sin(gx / 95) * Math.cos(gy / 110);
      const elev = Number((103.0 + valleyDip + ridgeRise).toFixed(2));
      cogoPoints.push({
        id: createId('cogo'),
        pointNumber: ptNum++,
        easting: gx,
        northing: gy,
        elevation: elev,
        code: Math.abs(gx) <= 40 && Math.abs(gy) <= 40 ? 'CL' : elev < 98.5 ? 'DRAIN' : 'TOPO',
      });
    }
  }

  const cogoBuilt = buildCogoPointEntities(cogoPoints, 1.4, 1);
  let nextLayers = ensureCivilLayer(
    doc.layers,
    cogoBuilt.layer.id,
    cogoBuilt.layer.name,
    cogoBuilt.layer.color,
    cogoBuilt.layer.linetype
  );
  nextLayers = ensureCivilLayer(nextLayers, 'C-ROAD-CL', 'C-ROAD-CL', '#ef4444', 'Center');
  nextLayers = ensureCivilLayer(nextLayers, 'C-ROAD-EDGE', 'C-ROAD-EDGE', '#38bdf8', 'Continuous');
  nextLayers = ensureCivilLayer(nextLayers, 'C-TIN-BNDY', 'C-TIN-BNDY', '#34d399', 'Dashed');

  const sampleAlignment = generateHorizontalAlignmentGeometry(
    [
      { x: -155, y: -95, radius: 0, spiralLength: 0 },
      { x: -25, y: -35, radius: 130, spiralLength: 28 },
      { x: 65, y: 55, radius: 140, spiralLength: 28 },
      { x: 155, y: 120, radius: 0, spiralLength: 0 },
    ],
    {
      name: 'RAIL-MAIN-01',
      startChainage: 0,
      stationInterval: 50,
      designSpeedKmh: 160,
      gaugeMm: 1676,
      maxCantMm: 165,
      drawRails: true,
      styleId: doc.activeTextStyleId,
    }
  );

  // Add concrete viaduct piers straddling the valley center
  const pierPositions = [
    { x: -22, y: -34, z: 0 },
    { x: 24, y: 14, z: 0 },
    { x: 66, y: 56, z: 0 },
  ];
  const samplePiers: Solid3DEntity[] = pierPositions.map((pos, idx) => ({
    id: createId('pier3d'),
    name: `Viaduct Pier P-${idx + 1}`,
    primitiveType: 'box',
    layerId: 'C-ROAD-EDGE',
    color: '#94a3b8',
    materialPreset: 'architectural_concrete',
    transparency: 0,
    position: { x: pos.x, y: pos.y, z: 0 },
    rotation: { x: 0, y: 0, z: 32 },
    scale: { x: 1, y: 1, z: 1 },
    params: {
      width: 5.5,
      depth: 8.5,
      height: 12.5,
      bevelSize: 0.25,
    },
    visible: true,
  }));

  const prevExistingPoints = doc.cogoPoints || [];
  const prevAlignments = doc.civilAlignments || [];

  return {
    ...doc,
    layers: nextLayers,
    cogoPoints: [...prevExistingPoints, ...cogoPoints],
    civilAlignments: [...prevAlignments, sampleAlignment.alignment],
    entities: [...doc.entities, ...cogoBuilt.entities, ...sampleAlignment.entities],
    solids3d: [...(doc.solids3d || []), ...samplePiers],
    settings: {
      ...doc.settings,
      visualStyle3d: 'shaded_edges',
      show2dUnderlayIn3d: true,
      civil3dWorld: {
        ...resolveCivil3DSettings(doc),
        showTerrainSurface: true,
        showCorridor3d: true,
        showCogoStakes3d: true,
        designDatumElev: 102.5,
      },
    },
  };
}

export interface CutFillVolumeReport {
  datumElev: number;
  balancedDatumElev: number;
  planArea: number;
  cutArea: number;
  fillArea: number;
  cutVolume: number;
  fillVolume: number;
  netVolume: number;
}

/**
 * Grid-integrated earthwork volume report comparing the IDW terrain surface against designDatumElev.
 */
export function computeCutFillVolumeReport(
  points: CogoPointEntry[],
  datumElev: number,
  gridDiv = 28
): CutFillVolumeReport | null {
  const stats = computeCivilTerrainStats(points, gridDiv);
  if (!stats) return null;
  const stepX = (stats.maxX - stats.minX) / gridDiv;
  const stepY = (stats.maxY - stats.minY) / gridDiv;
  const cellArea = stepX * stepY;

  let cutVolume = 0;
  let fillVolume = 0;
  let cutArea = 0;
  let fillArea = 0;
  let sumElev = 0;
  const cells = gridDiv * gridDiv;

  for (let r = 0; r < gridDiv; r++) {
    const cy = stats.minY + (r + 0.5) * stepY;
    for (let c = 0; c < gridDiv; c++) {
      const cx = stats.minX + (c + 0.5) * stepX;
      const elev = sampleTerrainElevationAt(points, cx, cy);
      sumElev += elev;
      const diff = elev - datumElev;
      if (diff > 0) {
        cutVolume += diff * cellArea;
        cutArea += cellArea;
      } else if (diff < 0) {
        fillVolume += -diff * cellArea;
        fillArea += cellArea;
      }
    }
  }

  return {
    datumElev,
    balancedDatumElev: cells > 0 ? sumElev / cells : datumElev,
    planArea: stats.areaSqUnits,
    cutArea,
    fillArea,
    cutVolume,
    fillVolume,
    netVolume: cutVolume - fillVolume,
  };
}

export interface PointGroupSummary {
  code: string;
  count: number;
  minElev: number;
  maxElev: number;
  meanElev: number;
}

export function computePointGroupSummaries(points: CogoPointEntry[]): PointGroupSummary[] {
  const groups = new Map<string, { count: number; min: number; max: number; sum: number }>();
  for (const pt of points) {
    const code = (pt.code || 'DEFAULT').trim().toUpperCase() || 'DEFAULT';
    const cur = groups.get(code);
    if (!cur) {
      groups.set(code, { count: 1, min: pt.elevation, max: pt.elevation, sum: pt.elevation });
    } else {
      cur.count += 1;
      if (pt.elevation < cur.min) cur.min = pt.elevation;
      if (pt.elevation > cur.max) cur.max = pt.elevation;
      cur.sum += pt.elevation;
    }
  }
  return Array.from(groups.entries())
    .map(([code, g]) => ({
      code,
      count: g.count,
      minElev: g.min,
      maxElev: g.max,
      meanElev: g.sum / g.count,
    }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

export function computeAlignmentTotalLength(alignment: HorizontalAlignmentData): number {
  if (!alignment.pis || alignment.pis.length < 2) return 0;
  try {
    const res = generateHorizontalAlignmentGeometry(alignment.pis, {
      name: alignment.name,
      startChainage: alignment.startChainage,
      stationInterval: alignment.stationInterval,
      designSpeedKmh: alignment.designSpeedKmh,
      gaugeMm: alignment.gaugeMm,
      maxCantMm: alignment.maxCantMm,
      drawRails: false,
    });
    const pts = res.centerlinePoints;
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return total;
  } catch {
    return 0;
  }
}

export function exportCogoPointsToCsv(points: CogoPointEntry[]): string {
  const header = 'PointNumber,Easting,Northing,Elevation,Code';
  const rows = points.map((p) => {
    const safeCode = String(p.code || '').replace(/[\r\n,]+/g, ' ').trim();
    return `${p.pointNumber},${p.easting.toFixed(3)},${p.northing.toFixed(3)},${p.elevation.toFixed(3)},${safeCode}`;
  });
  return [header, ...rows].join('\n');
}

export function appendSingleCogoPoint(
  doc: DrawingDocument,
  input: { easting: number; northing: number; elevation: number; code?: string; pointNumber?: number }
): DrawingDocument {
  const existing = doc.cogoPoints || [];
  const nextNum =
    input.pointNumber !== undefined && Number.isFinite(input.pointNumber)
      ? Math.round(input.pointNumber)
      : existing.reduce((m, p) => Math.max(m, p.pointNumber), 0) + 1;
  const pt: CogoPointEntry = {
    id: createId('cogo'),
    pointNumber: nextNum,
    easting: Number(input.easting),
    northing: Number(input.northing),
    elevation: Number(input.elevation),
    code: (input.code || 'TOPO').trim().toUpperCase() || 'TOPO',
  };
  const built = buildCogoPointEntities([pt], 1.4, 1);
  const nextLayers = ensureCivilLayer(
    doc.layers,
    built.layer.id,
    built.layer.name,
    built.layer.color,
    built.layer.linetype
  );
  return {
    ...doc,
    layers: nextLayers,
    cogoPoints: [...existing, pt],
    entities: [...doc.entities, ...built.entities],
  };
}

export function removeCivilAlignment(doc: DrawingDocument, alignmentId: string): DrawingDocument {
  return {
    ...doc,
    civilAlignments: (doc.civilAlignments || []).filter((a) => a.id !== alignmentId),
  };
}

export function createQuickPipeRunSolid(
  doc: DrawingDocument,
  options?: { name?: string; radius?: number; length?: number }
): DrawingDocument {
  const existingPipes = (doc.solids3d || []).filter((s) => s.primitiveType === 'cylinder');
  const nextIndex = existingPipes.length + 1;
  const nextLayers = ensureCivilLayer(doc.layers, 'C-STRM-PIPE', 'C-STRM-PIPE', '#38bdf8', 'Continuous');
  const offset = (nextIndex - 1) * 14;
  const pipe: Solid3DEntity = {
    id: createId('pipe3d'),
    name: options?.name || `Storm Pipe P-${nextIndex}`,
    primitiveType: 'cylinder',
    layerId: 'C-STRM-PIPE',
    color: '#38bdf8',
    materialPreset: 'architectural_concrete',
    transparency: 0,
    position: { x: -40 + offset, y: -20 + offset * 0.4, z: 0 },
    rotation: { x: 0, y: 90, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
    params: {
      radius: options?.radius ?? 0.9,
      height: options?.length ?? 28,
      sides: 20,
    },
    visible: true,
  };
  return {
    ...doc,
    layers: nextLayers,
    solids3d: [...(doc.solids3d || []), pipe],
  };
}

export function buildCivil3dReportText(doc: DrawingDocument): string {
  const cfg = resolveCivil3DSettings(doc);
  const cogo = doc.cogoPoints || [];
  const alignments = doc.civilAlignments || [];
  const solids = doc.solids3d || [];
  const stats = computeCivilTerrainStats(cogo);
  const vol = computeCutFillVolumeReport(cogo, cfg.designDatumElev);
  const groups = computePointGroupSummaries(cogo);

  const lines: string[] = [
    `=== CIVIL 3D / 3D WORLD ENGINEERING REPORT ===`,
    `Drawing: ${doc.metadata.filename || 'Drawing1.dwg'}`,
    `Survey Points: ${cogo.length}`,
    `Alignments: ${alignments.length}`,
    `3D Solids / Structures: ${solids.length}`,
    '',
    `--- Surface Settings ---`,
    `Surface Style: ${cfg.surfaceStyle}`,
    `Vertical Exaggeration: ${cfg.verticalExaggeration.toFixed(1)}x`,
    `Contour Interval: ${cfg.contourInterval.toFixed(2)} m`,
    `Corridor Width: ${cfg.corridorWidth.toFixed(2)} m | Depth: ${cfg.roadbedDepth.toFixed(2)} m`,
    `Cut Slope: ${cfg.cutSlopeRatio.toFixed(2)}:1 | Fill Slope: ${cfg.fillSlopeRatio.toFixed(2)}:1`,
    `Design Datum Elevation: ${cfg.designDatumElev.toFixed(2)} m`,
  ];

  if (stats) {
    lines.push(
      '',
      `--- TIN Terrain Summary ---`,
      `Grid Triangles: ${stats.triangleCount}`,
      `Elev Min / Mean / Max: ${stats.minElev.toFixed(2)} / ${stats.meanElev.toFixed(2)} / ${stats.maxElev.toFixed(2)} m`,
      `Plan Area: ${stats.areaSqUnits.toFixed(1)} sq. units`
    );
  }
  if (vol) {
    lines.push(
      '',
      `--- Cut / Fill Earthwork Balance ---`,
      `Cut Volume: ${vol.cutVolume.toFixed(1)} cu. units (Area: ${vol.cutArea.toFixed(1)})`,
      `Fill Volume: ${vol.fillVolume.toFixed(1)} cu. units (Area: ${vol.fillArea.toFixed(1)})`,
      `Net Volume (Cut - Fill): ${vol.netVolume.toFixed(1)} cu. units`,
      `Balanced Datum Elevation: ${vol.balancedDatumElev.toFixed(2)} m`
    );
  }
  if (groups.length > 0) {
    lines.push('', `--- Point Groups ---`);
    for (const g of groups) {
      lines.push(
        `  ${g.code}: ${g.count} pts | Elev ${g.minElev.toFixed(2)}..${g.maxElev.toFixed(2)} m (avg ${g.meanElev.toFixed(2)})`
      );
    }
  }
  if (alignments.length > 0) {
    lines.push('', `--- Alignments ---`);
    for (const al of alignments) {
      const len = computeAlignmentTotalLength(al);
      lines.push(
        `  ${al.name}: ${al.pis.length} PIs | Length ${len.toFixed(2)} | Design Speed ${al.designSpeedKmh} km/h`
      );
    }
  }
  return lines.join('\n');
}
