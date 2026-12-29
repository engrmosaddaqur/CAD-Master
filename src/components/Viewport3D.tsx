import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  Cad3DViewPreset,
  Cad3DVisualStyle,
  CadEntity,
  DrawingDocument,
  Point3D,
  Solid3DEntity,
  WorkspaceModuleMode,
} from '../engine/types';
import type { CadCommandId } from '../engine/commands';
import {
  CAD_3D_MATERIAL_PRESETS,
  buildSolidBufferGeometry,
  cadRotationToThreeEuler,
  cadToThreePos,
  createProceduralSurfaceTexture,
  threeEulerToCadRotation,
  threeToCadPos,
} from '../engine/solid3d';
import { CadToolIcon } from './CadIcons';
import {
  AutoCadViewCube,
  InCanvasViewportControls,
  STYLE_3D_OPTIONS,
} from './ViewportHudControls';
import {
  easeOutCubic,
  interpolateSphericalOffset3D,
} from '../engine/cameraAnimation';

import {
  buildCivilCorridorGroup,
  buildCivilTerrainGroup,
  buildCogoStakesGroup,
  computeCivilTerrainStats,
  resolveCivil3DSettings,
  sampleTerrainElevationAt,
} from '../engine/civil3dWorld';

export interface Viewport3DProps {
  doc: DrawingDocument;
  selectedSolidIds: Set<string>;
  onSelectSolids: (ids: Set<string>) => void;
  onUpdateSolidTransform: (id: string, position: Point3D, rotation: Point3D, scale: Point3D) => void;
  transformMode: 'translate' | 'rotate' | 'scale';
  onTransformModeChange: (mode: 'translate' | 'rotate' | 'scale') => void;
  visualStyle3d: Cad3DVisualStyle;
  onVisualStyle3dChange: (style: Cad3DVisualStyle) => void;
  projection3d: 'perspective' | 'orthographic';
  onProjection3dChange: (proj: 'perspective' | 'orthographic') => void;
  show2dUnderlay: boolean;
  onToggle2dUnderlay: () => void;
  showEdges: boolean;
  onToggleEdges: () => void;
  sectionPlane: { enabled: boolean; axis: 'x' | 'y' | 'z'; offset: number; flipped: boolean };
  onSectionPlaneChange: (sec: { enabled: boolean; axis: 'x' | 'y' | 'z'; offset: number; flipped: boolean }) => void;
  viewPresetRequest?: { preset: Cad3DViewPreset; seq: number } | null;
  continuousOrbit?: boolean;
  onContinuousOrbitChange?: (orbiting: boolean) => void;
  onRunCommand: (cmd: CadCommandId) => void;
  isSplitPane?: boolean;
  isWorld3dWorkspace?: boolean;
  onSwitchModuleMode?: (mode: WorkspaceModuleMode) => void;
  onSelectVisualStyle2d?: (style: DrawingDocument['settings']['visualStyle']) => void;
  onToggleViewCube?: () => void;
  onToggleNavBar?: () => void;
  onOpenMultiViewport?: () => void;
  onOpenNamedViews?: () => void;
  onOpenVisualStyles?: () => void;
  onSetWcsWorld?: () => void;
  onRotateUcs?: (deltaDeg: number) => void;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _box3 = new THREE.Box3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGLRenderer(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Microsoft Basic Render/i.test(renderer);
  } catch {
    return true;
  }
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.LineSegments;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as THREE.Mesh).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      });
    } else if (mat) {
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) std.map.dispose();
      mat.dispose();
    }
  });
}

function computeSceneBounds(doc: DrawingDocument): { center: THREE.Vector3; radius: number } {
  const b = new THREE.Box3();
  for (const ent of doc.entities) {
    if (ent.type === 'line') {
      b.expandByPoint(cadToThreePos({ x: ent.p1.x, y: ent.p1.y, z: 0 }));
      b.expandByPoint(cadToThreePos({ x: ent.p2.x, y: ent.p2.y, z: 0 }));
    } else if (ent.type === 'rect') {
      b.expandByPoint(cadToThreePos({ x: ent.p1.x, y: ent.p1.y, z: 0 }));
      b.expandByPoint(cadToThreePos({ x: ent.p2.x, y: ent.p2.y, z: 0 }));
    } else if (ent.type === 'circle') {
      b.expandByPoint(cadToThreePos({ x: ent.center.x - ent.radius, y: ent.center.y - ent.radius, z: 0 }));
      b.expandByPoint(cadToThreePos({ x: ent.center.x + ent.radius, y: ent.center.y + ent.radius, z: 0 }));
    } else if (ent.type === 'polyline' || ent.type === 'mline') {
      for (const p of ent.points) {
        b.expandByPoint(cadToThreePos({ x: p.x, y: p.y, z: 0 }));
      }
    } else if (ent.type === 'spline') {
      for (const p of ent.controlPoints) {
        b.expandByPoint(cadToThreePos({ x: p.x, y: p.y, z: 0 }));
      }
    }
  }
  for (const s of doc.solids3d || []) {
    if (s.visible === false) continue;
    const p = cadToThreePos(s.position);
    const est = Math.max(
      s.params.width || 0,
      s.params.depth || 0,
      s.params.height || 0,
      (s.params.radius || s.params.majorRadius || 15) * 2,
      20
    );
    b.expandByPoint(new THREE.Vector3(p.x - est * 0.6, p.y, p.z - est * 0.6));
    b.expandByPoint(new THREE.Vector3(p.x + est * 0.6, p.y + est, p.z + est * 0.6));
  }
  const cogo = doc.cogoPoints || [];
  if (cogo.length > 0) {
    const civilSettings = resolveCivil3DSettings(doc);
    const vExag = Math.max(0.5, Math.min(12, civilSettings.verticalExaggeration || 2));
    const minElev = cogo.reduce((m, pt) => Math.min(m, pt.elevation), Infinity);
    for (const pt of cogo) {
      b.expandByPoint(new THREE.Vector3(pt.easting, Math.max(0, (pt.elevation - minElev) * vExag), -pt.northing));
    }
  }
  for (const al of doc.civilAlignments || []) {
    for (const pi of al.pis || []) {
      b.expandByPoint(new THREE.Vector3(pi.x, 4, -pi.y));
    }
  }
  if (b.isEmpty()) {
    return { center: new THREE.Vector3(0, 8, 0), radius: 55 };
  }
  const c = new THREE.Vector3();
  const sz = new THREE.Vector3();
  b.getCenter(c);
  b.getSize(sz);
  return { center: c, radius: Math.max(25, sz.length() * 0.65) };
}

function appendEntitySegments(
  ent: CadEntity,
  colorHex: string,
  buckets: Map<string, number[]>
): void {
  let arr = buckets.get(colorHex);
  if (!arr) {
    arr = [];
    buckets.set(colorHex, arr);
  }
  const y = 0.04; // lift slightly above ground grid so crisp 2D lines never z-fight
  const seg = (x1: number, y1: number, x2: number, y2: number) => {
    arr!.push(x1, y, -y1, x2, y, -y2);
  };

  switch (ent.type) {
    case 'line':
      seg(ent.p1.x, ent.p1.y, ent.p2.x, ent.p2.y);
      break;
    case 'rect':
      seg(ent.p1.x, ent.p1.y, ent.p2.x, ent.p1.y);
      seg(ent.p2.x, ent.p1.y, ent.p2.x, ent.p2.y);
      seg(ent.p2.x, ent.p2.y, ent.p1.x, ent.p2.y);
      seg(ent.p1.x, ent.p2.y, ent.p1.x, ent.p1.y);
      break;
    case 'polyline': {
      for (let i = 0; i < ent.points.length - 1; i++) {
        seg(ent.points[i].x, ent.points[i].y, ent.points[i + 1].x, ent.points[i + 1].y);
      }
      if (ent.closed && ent.points.length >= 3) {
        const last = ent.points[ent.points.length - 1];
        seg(last.x, last.y, ent.points[0].x, ent.points[0].y);
      }
      break;
    }
    case 'spline': {
      for (let i = 0; i < ent.controlPoints.length - 1; i++) {
        seg(
          ent.controlPoints[i].x,
          ent.controlPoints[i].y,
          ent.controlPoints[i + 1].x,
          ent.controlPoints[i + 1].y
        );
      }
      if (ent.closed && ent.controlPoints.length >= 3) {
        const last = ent.controlPoints[ent.controlPoints.length - 1];
        seg(last.x, last.y, ent.controlPoints[0].x, ent.controlPoints[0].y);
      }
      break;
    }
    case 'mline': {
      for (let i = 0; i < ent.points.length - 1; i++) {
        seg(ent.points[i].x, ent.points[i].y, ent.points[i + 1].x, ent.points[i + 1].y);
      }
      break;
    }
    case 'circle': {
      const steps = 40;
      for (let i = 0; i < steps; i++) {
        const a0 = (i / steps) * Math.PI * 2;
        const a1 = ((i + 1) / steps) * Math.PI * 2;
        seg(
          ent.center.x + Math.cos(a0) * ent.radius,
          ent.center.y + Math.sin(a0) * ent.radius,
          ent.center.x + Math.cos(a1) * ent.radius,
          ent.center.y + Math.sin(a1) * ent.radius
        );
      }
      break;
    }
    case 'arc': {
      const start = (ent.startAngle * Math.PI) / 180;
      let end = (ent.endAngle * Math.PI) / 180;
      if (end <= start) end += Math.PI * 2;
      const steps = 24;
      for (let i = 0; i < steps; i++) {
        const a0 = start + (i / steps) * (end - start);
        const a1 = start + ((i + 1) / steps) * (end - start);
        seg(
          ent.center.x + Math.cos(a0) * ent.radius,
          ent.center.y + Math.sin(a0) * ent.radius,
          ent.center.x + Math.cos(a1) * ent.radius,
          ent.center.y + Math.sin(a1) * ent.radius
        );
      }
      break;
    }
    case 'polygon': {
      const sides = Math.max(3, ent.sides);
      const rot = ((ent.rotation || 0) * Math.PI) / 180;
      for (let i = 0; i < sides; i++) {
        const a0 = rot + (i / sides) * Math.PI * 2;
        const a1 = rot + ((i + 1) / sides) * Math.PI * 2;
        seg(
          ent.center.x + Math.cos(a0) * ent.radius,
          ent.center.y + Math.sin(a0) * ent.radius,
          ent.center.x + Math.cos(a1) * ent.radius,
          ent.center.y + Math.sin(a1) * ent.radius
        );
      }
      break;
    }
    case 'ellipse': {
      const steps = 36;
      const rot = ((ent.rotation || 0) * Math.PI) / 180;
      const cR = Math.cos(rot);
      const sR = Math.sin(rot);
      const pt = (a: number) => {
        const lx = Math.cos(a) * ent.rx;
        const ly = Math.sin(a) * ent.ry;
        return { x: ent.center.x + lx * cR - ly * sR, y: ent.center.y + lx * sR + ly * cR };
      };
      for (let i = 0; i < steps; i++) {
        const p0 = pt((i / steps) * Math.PI * 2);
        const p1 = pt(((i + 1) / steps) * Math.PI * 2);
        seg(p0.x, p0.y, p1.x, p1.y);
      }
      break;
    }
    default:
      break;
  }
}

const VISUAL_STYLE_OPTIONS: Array<{ id: Cad3DVisualStyle; label: string }> = [
  { id: 'realistic', label: 'Realistic' },
  { id: 'shaded_edges', label: 'Shaded with Edges' },
  { id: 'conceptual', label: 'Conceptual' },
  { id: 'wireframe_3d', label: 'Wireframe (3D)' },
  { id: 'hidden_3d', label: 'Hidden' },
  { id: 'xray_3d', label: 'X-Ray' },
];

export const Viewport3D: React.FC<Viewport3DProps> = ({
  doc,
  selectedSolidIds,
  onSelectSolids,
  onUpdateSolidTransform,
  transformMode,
  onTransformModeChange,
  visualStyle3d,
  onVisualStyle3dChange,
  projection3d,
  onProjection3dChange,
  show2dUnderlay,
  onToggle2dUnderlay,
  showEdges,
  onToggleEdges,
  sectionPlane,
  onSectionPlaneChange,
  viewPresetRequest,
  continuousOrbit,
  onContinuousOrbitChange,
  onRunCommand,
  isSplitPane,
  isWorld3dWorkspace = false,
  onSwitchModuleMode,
  onSelectVisualStyle2d,
  onToggleViewCube,
  onToggleNavBar,
  onOpenMultiViewport,
  onOpenNamedViews,
  onOpenVisualStyles,
  onSetWcsWorld,
  onRotateUcs,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [activePresetLabel, setActivePresetLabel] = useState<string>(() =>
    isWorld3dWorkspace ? 'Top' : 'SW Isometric'
  );
  const isWorld3dMountRef = useRef(isWorld3dWorkspace);
  isWorld3dMountRef.current = isWorld3dWorkspace;
  const [compassDeg, setCompassDeg] = useState<number>(() => (isWorld3dWorkspace ? 0 : 45));
  const [terrainProbe, setTerrainProbe] = useState<{
    easting: number;
    northing: number;
    elevation: number;
    slopePct: number;
  } | null>(null);
  const [localTurntable, setLocalTurntable] = useState(false);
  const isTurntableActive = continuousOrbit ?? localTurntable;
  const turntableRef = useRef(isTurntableActive);
  turntableRef.current = isTurntableActive;
  const turntableLastTsRef = useRef<number>(0);
  const onContinuousOrbitRef = useRef(onContinuousOrbitChange);
  onContinuousOrbitRef.current = onContinuousOrbitChange;
  const reducedMotionRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const isSoftwareGlRef = useRef<boolean>(detectSoftwareWebGLRenderer());
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const perspCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orthoCameraRef = useRef<THREE.OrthographicCamera | null>(null);
  const activeCameraRef = useRef<THREE.Camera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const solidsGroupRef = useRef<THREE.Group | null>(null);
  const underlayGroupRef = useRef<THREE.Group | null>(null);
  const gridGroupRef = useRef<THREE.Group | null>(null);
  const civilWorldGroupRef = useRef<THREE.Group | null>(null);
  const terrainMeshRef = useRef<THREE.Mesh | null>(null);
  const prevCivilCountRef = useRef<number>(0);
  const lastProbeTsRef = useRef<number>(0);
  const solidMeshMapRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const clippingPlaneRef = useRef<THREE.Plane>(new THREE.Plane(new THREE.Vector3(0, -1, 0), 100));
  const needsRenderRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const animCameraRef = useRef<{
    startOffset: THREE.Vector3;
    endOffset: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    startTime: number;
    durationMs: number;
  } | null>(null);
  const orthoHalfHeightRef = useRef<number>(60);
  const initialFramedRef = useRef<boolean>(false);

  // Refs for latest callbacks inside imperative Three.js handlers
  const docRef = useRef(doc);
  docRef.current = doc;
  const selectedIdsRef = useRef(selectedSolidIds);
  selectedIdsRef.current = selectedSolidIds;
  const onSelectRef = useRef(onSelectSolids);
  onSelectRef.current = onSelectSolids;
  const onTransformRef = useRef(onUpdateSolidTransform);
  onTransformRef.current = onUpdateSolidTransform;

  const scheduleRender = useCallback(() => {
    needsRenderRef.current = true;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(function tick() {
      rafRef.current = null;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const cam = activeCameraRef.current;
      const orbit = orbitRef.current;
      if (!renderer || !scene || !cam || !orbit) return;

      let keepAnimating = false;
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (animCameraRef.current) {
        const anim = animCameraRef.current;
        const rawT = reducedMotionRef.current
          ? 1
          : Math.min(1, Math.max(0, (now - anim.startTime) / anim.durationMs));
        const easeT = easeOutCubic(rawT);
        const nextTarget = anim.startTarget.clone().lerp(anim.endTarget, easeT);
        const nextOffset = interpolateSphericalOffset3D(
          anim.startOffset,
          anim.endOffset,
          rawT,
          easeOutCubic
        );
        orbit.target.copy(nextTarget);
        cam.position.set(
          nextTarget.x + nextOffset.x,
          nextTarget.y + nextOffset.y,
          nextTarget.z + nextOffset.z
        );
        if (rawT >= 1) {
          animCameraRef.current = null;
        } else {
          keepAnimating = true;
        }
        orbit.update();
      } else if (turntableRef.current && !reducedMotionRef.current) {
        const prevTs = turntableLastTsRef.current || now;
        const dtSec = Math.min(0.05, Math.max(0, (now - prevTs) / 1000));
        turntableLastTsRef.current = now;
        const offset = cam.position.clone().sub(orbit.target);
        offset.applyAxisAngle(_yAxis, dtSec * 0.48);
        cam.position.copy(orbit.target).add(offset);
        orbit.update();
        keepAnimating = true;
      } else {
        turntableLastTsRef.current = 0;
      }

      if (needsRenderRef.current || keepAnimating) {
        needsRenderRef.current = false;
        renderer.render(scene, cam);
        if (isSoftwareGlRef.current) {
          const gl = renderer.getContext();
          if (gl && 'fenceSync' in gl) {
            const sync = (gl as WebGL2RenderingContext).fenceSync(
              (gl as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
              0
            );
            if (sync) {
              gl.flush();
              (gl as WebGL2RenderingContext).deleteSync(sync);
            }
          }
        }
      }

      if (keepAnimating || needsRenderRef.current) {
        rafRef.current = requestAnimationFrame(tick);
      }
    });
  }, []);

  useEffect(() => {
    if (isTurntableActive) {
      turntableLastTsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
      scheduleRender();
    } else {
      turntableLastTsRef.current = 0;
    }
  }, [isTurntableActive, scheduleRender]);

  const applyViewPreset = useCallback(
    (preset: Cad3DViewPreset, immediate = false) => {
      const bounds = computeSceneBounds(docRef.current);
      const dist = Math.max(45, bounds.radius * 2.1);
      const c = bounds.center;
      const dir = new THREE.Vector3();
      const cam = activeCameraRef.current;
      if (!cam || !orbitRef.current) return;

      switch (preset) {
        case 'top':
          dir.set(0, 1, 0.001);
          setActivePresetLabel('Top');
          break;
        case 'bottom':
          dir.set(0, -1, 0.001);
          setActivePresetLabel('Bottom');
          break;
        case 'front':
          dir.set(0, 0, 1);
          setActivePresetLabel('Front');
          break;
        case 'back':
          dir.set(0, 0, -1);
          setActivePresetLabel('Back');
          break;
        case 'right':
          dir.set(1, 0, 0);
          setActivePresetLabel('Right');
          break;
        case 'left':
          dir.set(-1, 0, 0);
          setActivePresetLabel('Left');
          break;
        case 'sw_iso':
          dir.set(-1, 0.82, 1);
          setActivePresetLabel('SW Isometric');
          break;
        case 'se_iso':
          dir.set(1, 0.82, 1);
          setActivePresetLabel('SE Isometric');
          break;
        case 'ne_iso':
          dir.set(1, 0.82, -1);
          setActivePresetLabel('NE Isometric');
          break;
        case 'nw_iso':
          dir.set(-1, 0.82, -1);
          setActivePresetLabel('NW Isometric');
          break;
      }

      dir.normalize().multiplyScalar(dist);
      _targetPos.copy(c).add(dir);
      _targetLook.copy(c);

      if (orthoCameraRef.current) {
        orthoHalfHeightRef.current = Math.max(15, bounds.radius * 1.15);
        const container = mountRef.current;
        if (container) {
          const aspect = Math.max(0.1, container.clientWidth / Math.max(1, container.clientHeight));
          orthoCameraRef.current.left = -orthoHalfHeightRef.current * aspect;
          orthoCameraRef.current.right = orthoHalfHeightRef.current * aspect;
          orthoCameraRef.current.top = orthoHalfHeightRef.current;
          orthoCameraRef.current.bottom = -orthoHalfHeightRef.current;
          orthoCameraRef.current.updateProjectionMatrix();
        }
      }

      if (immediate || reducedMotionRef.current) {
        cam.position.copy(_targetPos);
        orbitRef.current.target.copy(_targetLook);
        orbitRef.current.update();
        animCameraRef.current = null;
      } else {
        const startTarget = orbitRef.current.target.clone();
        const startOffset = cam.position.clone().sub(startTarget);
        const endTarget = _targetLook.clone();
        const endOffset = _targetPos.clone().sub(_targetLook);
        animCameraRef.current = {
          startOffset,
          endOffset,
          startTarget,
          endTarget,
          startTime: typeof performance !== 'undefined' ? performance.now() : Date.now(),
          durationMs: 340,
        };
      }
      scheduleRender();
    },
    [scheduleRender]
  );

  const rotateCameraAzimuth = useCallback(
    (deltaDeg: number) => {
      const cam = activeCameraRef.current;
      const orbit = orbitRef.current;
      if (!cam || !orbit) return;
      const startTarget = orbit.target.clone();
      const startOffset = cam.position.clone().sub(startTarget);
      const endOffset = startOffset
        .clone()
        .applyAxisAngle(_yAxis, THREE.MathUtils.degToRad(deltaDeg));
      if (reducedMotionRef.current) {
        cam.position.copy(startTarget).add(endOffset);
        orbit.update();
        animCameraRef.current = null;
      } else {
        animCameraRef.current = {
          startOffset,
          endOffset,
          startTarget,
          endTarget: startTarget.clone(),
          startTime: typeof performance !== 'undefined' ? performance.now() : Date.now(),
          durationMs: 260,
        };
      }
      scheduleRender();
    },
    [scheduleRender]
  );

  // One-time Three.js WebGL context & studio rig bootstrap
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoft = isSoftwareGlRef.current;
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const aspect = width / height;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      powerPreference: isSoft ? 'low-power' : 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(isSoft ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = !isSoft;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131720');
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envGeoScene = new RoomEnvironment();
    const envRT = pmrem.fromScene(envGeoScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.6;
    envGeoScene.dispose();
    pmrem.dispose();

    const persp = new THREE.PerspectiveCamera(42, aspect, 0.1, 200000);
    persp.position.set(-65, 55, 65);
    perspCameraRef.current = persp;

    const hh = orthoHalfHeightRef.current;
    const ortho = new THREE.OrthographicCamera(-hh * aspect, hh * aspect, hh, -hh, -100000, 100000);
    ortho.position.copy(persp.position);
    orthoCameraRef.current = ortho;

    activeCameraRef.current = projection3d === 'orthographic' ? ortho : persp;

    // 3-point CAD studio lighting rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1a202c, 0.6);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.35);
    keyLight.position.set(120, 190, 110);
    if (!isSoft) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 10;
      keyLight.shadow.camera.far = 1200;
      keyLight.shadow.camera.left = -180;
      keyLight.shadow.camera.right = 180;
      keyLight.shadow.camera.top = 180;
      keyLight.shadow.camera.bottom = -180;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.45);
    rimLight.position.set(-140, 80, -130);
    scene.add(rimLight);

    const gridGroup = new THREE.Group();
    gridGroupRef.current = gridGroup;
    scene.add(gridGroup);

    const civilWorldGroup = new THREE.Group();
    civilWorldGroupRef.current = civilWorldGroup;
    scene.add(civilWorldGroup);

    const underlayGroup = new THREE.Group();
    underlayGroupRef.current = underlayGroup;
    scene.add(underlayGroup);

    const solidsGroup = new THREE.Group();
    solidsGroupRef.current = solidsGroup;
    scene.add(solidsGroup);

    const orbit = new OrbitControls(activeCameraRef.current, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.14;
    orbit.screenSpacePanning = true;
    orbit.maxDistance = 80000;
    orbit.minDistance = 2;
    orbitRef.current = orbit;

    const transform = new TransformControls(activeCameraRef.current, renderer.domElement);
    transform.setSize(0.85);
    scene.add(transform.getHelper());
    transformRef.current = transform;

    const handleOrbitStart = () => {
      animCameraRef.current = null;
      if (turntableRef.current) {
        setLocalTurntable(false);
        onContinuousOrbitRef.current?.(false);
      }
      scheduleRender();
    };
    const handleOrbitChange = () => {
      const azDeg = Math.round((orbit.getAzimuthalAngle() * 180) / Math.PI);
      setCompassDeg((prev) => (prev !== azDeg ? azDeg : prev));
      scheduleRender();
    };
    orbit.addEventListener('start', handleOrbitStart);
    orbit.addEventListener('change', handleOrbitChange);

    const handleTransformDragging = (event: THREE.Event & { value?: boolean }) => {
      orbit.enabled = !event.value;
      if (!event.value && transform.object) {
        const obj = transform.object;
        const solidId = obj.userData?.solidId as string | undefined;
        if (solidId) {
          onTransformRef.current(
            solidId,
            threeToCadPos(obj.position),
            threeEulerToCadRotation(obj.rotation),
            { x: obj.scale.x, y: obj.scale.z, z: obj.scale.y }
          );
        }
      }
      scheduleRender();
    };
    const handleTransformChange = () => {
      scheduleRender();
    };
    transform.addEventListener('dragging-changed', handleTransformDragging as never);
    transform.addEventListener('change', handleTransformChange);

    // Raycast click-selection (guard against orbit/gizmo drags)
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0 || transform.dragging) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const cam = activeCameraRef.current;
      if (!cam) return;
      _raycaster.setFromCamera(_ndc, cam);
      const meshes = Array.from(solidMeshMapRef.current.values());
      const hits = _raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.solidId as string | undefined;
        if (hitId) {
          const next = new Set(e.shiftKey ? selectedIdsRef.current : []);
          if (e.shiftKey && next.has(hitId)) next.delete(hitId);
          else next.add(hitId);
          onSelectRef.current(next);
          return;
        }
      }
      if (!e.shiftKey && selectedIdsRef.current.size > 0) {
        onSelectRef.current(new Set());
      }
    };
    // Throttled Civil 3D Terrain Surface Raycast Probe
    const onPointerMove = (e: PointerEvent) => {
      const tMesh = terrainMeshRef.current;
      const cam = activeCameraRef.current;
      const cogo = docRef.current.cogoPoints || [];
      if (!tMesh || !cam || cogo.length < 3 || transform.dragging) return;
      const nowTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowTs - lastProbeTsRef.current < 48) return;
      lastProbeTsRef.current = nowTs;
      const rect = renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, cam);
      const hits = _raycaster.intersectObject(tMesh, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const easting = pt.x;
        const northing = -pt.z;
        const elev = sampleTerrainElevationAt(cogo, easting, northing);
        const eDx = sampleTerrainElevationAt(cogo, easting + 1, northing) - elev;
        const eDy = sampleTerrainElevationAt(cogo, easting, northing + 1) - elev;
        const slopePct = Math.hypot(eDx, eDy) * 100;
        setTerrainProbe({
          easting: Number(easting.toFixed(2)),
          northing: Number(northing.toFixed(2)),
          elevation: Number(elev.toFixed(2)),
          slopePct: Number(slopePct.toFixed(1)),
        });
      } else {
        setTerrainProbe((prev) => (prev ? null : prev));
      }
    };
    const onPointerLeave = () => {
      setTerrainProbe((prev) => (prev ? null : prev));
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      scheduleRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        const asp = w / h;
        renderer.setSize(w, h);
        persp.aspect = asp;
        persp.updateProjectionMatrix();
        const oh = orthoHalfHeightRef.current;
        ortho.left = -oh * asp;
        ortho.right = oh * asp;
        ortho.top = oh;
        ortho.bottom = -oh;
        ortho.updateProjectionMatrix();
        scheduleRender();
      }
    });
    ro.observe(container);

    // Frame initial camera cleanly on mount (Top View in 3D World / Civil 3D mode)
    initialFramedRef.current = true;
    applyViewPreset(isWorld3dMountRef.current ? 'top' : 'sw_iso', true);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      orbit.removeEventListener('start', handleOrbitStart);
      orbit.removeEventListener('change', handleOrbitChange);
      transform.removeEventListener('dragging-changed', handleTransformDragging as never);
      transform.removeEventListener('change', handleTransformChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      transform.dispose();
      orbit.dispose();
      disposeObjectSubtree(solidsGroup);
      disposeObjectSubtree(underlayGroup);
      disposeObjectSubtree(civilWorldGroup);
      disposeObjectSubtree(gridGroup);
      envRT.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
    };
  }, [applyViewPreset, scheduleRender]);

  // Sync camera projection mode & TransformControls mode
  useEffect(() => {
    const persp = perspCameraRef.current;
    const ortho = orthoCameraRef.current;
    const orbit = orbitRef.current;
    const transform = transformRef.current;
    if (!persp || !ortho || !orbit || !transform) return;

    const prevCam = activeCameraRef.current || persp;
    const nextCam = projection3d === 'orthographic' ? ortho : persp;
    if (prevCam !== nextCam) {
      nextCam.position.copy(prevCam.position);
      nextCam.quaternion.copy(prevCam.quaternion);
      if (nextCam === ortho) {
        const dist = prevCam.position.distanceTo(orbit.target);
        orthoHalfHeightRef.current = Math.max(8, dist * Math.tan(THREE.MathUtils.degToRad(persp.fov * 0.5)));
        const container = mountRef.current;
        if (container) {
          const asp = Math.max(0.1, container.clientWidth / Math.max(1, container.clientHeight));
          ortho.left = -orthoHalfHeightRef.current * asp;
          ortho.right = orthoHalfHeightRef.current * asp;
          ortho.top = orthoHalfHeightRef.current;
          ortho.bottom = -orthoHalfHeightRef.current;
          ortho.updateProjectionMatrix();
        }
      }
      activeCameraRef.current = nextCam;
      orbit.object = nextCam;
      transform.camera = nextCam;
      orbit.update();
    }
    transform.setMode(transformMode);
    scheduleRender();
  }, [projection3d, transformMode, scheduleRender]);

  // Trigger camera preset requests from Ribbon/Menus/ViewCube
  useEffect(() => {
    if (!viewPresetRequest) return;
    applyViewPreset(viewPresetRequest.preset, false);
  }, [viewPresetRequest, applyViewPreset]);

  // Sync adaptive Ground Grid & WCS XYZ Axis Triad
  useEffect(() => {
    const gridGroup = gridGroupRef.current;
    if (!gridGroup) return;
    disposeObjectSubtree(gridGroup);
    gridGroup.clear();

    const bounds = computeSceneBounds(doc);
    const extent = Math.pow(10, Math.ceil(Math.log10(Math.max(80, bounds.radius * 3.5))));
    const divisions = Math.min(40, Math.max(16, Math.round(extent / (extent / 20))));
    const grid = new THREE.GridHelper(extent, divisions, 0x334155, 0x1e293b);
    grid.position.set(bounds.center.x, 0, bounds.center.z);
    gridGroup.add(grid);

    // Ground plane to catch subtle soft shadows
    if (!isSoftwareGlRef.current) {
      const planeGeo = new THREE.PlaneGeometry(extent, extent);
      planeGeo.rotateX(-Math.PI / 2);
      const planeMat = new THREE.ShadowMaterial({ opacity: 0.22 });
      const shadowFloor = new THREE.Mesh(planeGeo, planeMat);
      shadowFloor.position.set(bounds.center.x, -0.02, bounds.center.z);
      shadowFloor.receiveShadow = true;
      gridGroup.add(shadowFloor);
    }

    // CAD WCS Axis Triad at origin (X=Red, CAD+Y/Three-Z=Green, CAD+Z/Three+Y=Blue)
    const axisLen = Math.max(15, extent * 0.14);
    const makeAxis = (to: THREE.Vector3, color: number) => {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.06, 0), to]);
      const m = new THREE.LineBasicMaterial({ color });
      return new THREE.LineSegments(g, m);
    };
    gridGroup.add(makeAxis(new THREE.Vector3(axisLen, 0.06, 0), 0xef4444));
    gridGroup.add(makeAxis(new THREE.Vector3(0, 0.06, -axisLen), 0x22c55e));
    gridGroup.add(makeAxis(new THREE.Vector3(0, axisLen, 0), 0x38bdf8));

    scheduleRender();
  }, [doc.entities.length, doc.solids3d?.length, doc.cogoPoints?.length, doc.civilAlignments?.length, scheduleRender]);

  // Sync 3D World Sky / Horizon Lighting + Civil 3D Terrain, Corridors & COGO Stakes
  useEffect(() => {
    const scene = sceneRef.current;
    const civilGroup = civilWorldGroupRef.current;
    if (!scene || !civilGroup) return;

    disposeObjectSubtree(civilGroup);
    civilGroup.clear();
    terrainMeshRef.current = null;

    const cogo = doc.cogoPoints || [];
    const alignments = doc.civilAlignments || [];
    const civilSettings = resolveCivil3DSettings(doc);
    const hasCivilData = cogo.length >= 3 || alignments.length > 0;

    if (isWorld3dWorkspace && visualStyle3d === 'wireframe_3d') {
      scene.background = new THREE.Color('#212830');
      scene.fog = null;
    } else if (isWorld3dWorkspace) {
      scene.background = new THREE.Color('#162235');
      scene.fog = new THREE.FogExp2('#162235', 0.0011);
    } else {
      scene.background = new THREE.Color('#131720');
      scene.fog = null;
    }

    let baseElev = civilSettings.designDatumElev || 100;
    const vExag = Math.max(0.5, Math.min(12, civilSettings.verticalExaggeration || 2));

    if (civilSettings.showTerrainSurface && cogo.length >= 3) {
      const terrainBuilt = buildCivilTerrainGroup(cogo, civilSettings);
      if (terrainBuilt) {
        baseElev = terrainBuilt.baseElev;
        civilGroup.add(terrainBuilt.group);
        terrainBuilt.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh && obj.userData?.isTerrainSurface) {
            terrainMeshRef.current = obj as THREE.Mesh;
          }
        });
      }
    } else if (cogo.length > 0) {
      const st = computeCivilTerrainStats(cogo);
      if (st) baseElev = st.minElev;
    }

    if (civilSettings.showCogoStakes3d && cogo.length > 0) {
      const stakes = buildCogoStakesGroup(cogo, baseElev, vExag);
      if (stakes) civilGroup.add(stakes);
    }

    if (civilSettings.showCorridor3d && alignments.length > 0) {
      const corridor = buildCivilCorridorGroup(alignments, cogo, baseElev, civilSettings);
      if (corridor) civilGroup.add(corridor);
    }

    prevCivilCountRef.current = cogo.length + alignments.length;

    scheduleRender();
  }, [
    doc.cogoPoints,
    doc.civilAlignments,
    doc.settings.civil3dWorld,
    isWorld3dWorkspace,
    visualStyle3d,
    scheduleRender,
  ]);

  // Sync live 2D Plan Underlay
  useEffect(() => {
    const underlayGroup = underlayGroupRef.current;
    if (!underlayGroup) return;
    disposeObjectSubtree(underlayGroup);
    underlayGroup.clear();
    if (!show2dUnderlay) {
      scheduleRender();
      return;
    }

    const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
    const buckets = new Map<string, number[]>();
    for (const ent of doc.entities) {
      const layer = layerMap.get(ent.layerId);
      if (layer && (!layer.visible || layer.frozen)) continue;
      const col = !ent.color || ent.color === 'BYLAYER' ? layer?.color || '#94a3b8' : ent.color;
      appendEntitySegments(ent, col, buckets);
    }

    for (const [hex, verts] of buckets.entries()) {
      if (verts.length < 6) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.72,
      });
      underlayGroup.add(new THREE.LineSegments(geo, mat));
    }
    scheduleRender();
  }, [doc.entities, doc.layers, show2dUnderlay, scheduleRender]);

  // Sync 3D Solids + Section Plane + Visual Styles + TransformControls target
  useEffect(() => {
    const solidsGroup = solidsGroupRef.current;
    const transform = transformRef.current;
    if (!solidsGroup || !transform) return;

    disposeObjectSubtree(solidsGroup);
    solidsGroup.clear();
    solidMeshMapRef.current.clear();

    const bounds = computeSceneBounds(doc);
    const clipPlane = clippingPlaneRef.current;
    if (sectionPlane.enabled) {
      const sign = sectionPlane.flipped ? 1 : -1;
      if (sectionPlane.axis === 'x') {
        clipPlane.normal.set(sign, 0, 0);
        clipPlane.constant = -sign * (bounds.center.x + sectionPlane.offset);
      } else if (sectionPlane.axis === 'y') {
        clipPlane.normal.set(0, 0, -sign);
        clipPlane.constant = sign * (bounds.center.z - sectionPlane.offset);
      } else {
        clipPlane.normal.set(0, sign, 0);
        clipPlane.constant = -sign * Math.max(0, bounds.center.y + sectionPlane.offset);
      }
    }
    const activeClips = sectionPlane.enabled ? [clipPlane] : [];

    const layerMap = new Map(doc.layers.map((l) => [l.id, l]));
    const isSoft = isSoftwareGlRef.current;
    const maxAniso = rendererRef.current?.capabilities.getMaxAnisotropy() || 4;
    let firstSelectedUnlockedMesh: THREE.Mesh | null = null;

    for (const solid of doc.solids3d || []) {
      const layer = layerMap.get(solid.layerId);
      if (solid.visible === false || (layer && (!layer.visible || layer.frozen))) continue;

      const isSelected = selectedSolidIds.has(solid.id);
      const geo = buildSolidBufferGeometry(solid);
      const preset = CAD_3D_MATERIAL_PRESETS[solid.materialPreset] || CAD_3D_MATERIAL_PRESETS.layer_color;

      const resolvedHex =
        solid.materialPreset === 'layer_color'
          ? !solid.color || solid.color === 'BYLAYER'
            ? layer?.color || preset.baseColor
            : solid.color
          : preset.baseColor;

      const solidOpacity = solid.transparency ? Math.max(0.1, 1 - solid.transparency / 100) : 1;

      let mat: THREE.Material;
      if (visualStyle3d === 'wireframe_3d') {
        mat = new THREE.MeshBasicMaterial({
          color: isSelected ? '#38bdf8' : resolvedHex,
          wireframe: true,
          clippingPlanes: activeClips,
        });
      } else if (visualStyle3d === 'hidden_3d') {
        mat = new THREE.MeshBasicMaterial({
          color: '#131720',
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
          clippingPlanes: activeClips,
          side: THREE.DoubleSide,
        });
      } else if (visualStyle3d === 'xray_3d') {
        mat = new THREE.MeshStandardMaterial({
          color: resolvedHex,
          roughness: 0.45,
          metalness: 0.15,
          transparent: true,
          opacity: Math.min(0.42, solidOpacity),
          depthWrite: false,
          clippingPlanes: activeClips,
          side: THREE.DoubleSide,
        });
      } else if (visualStyle3d === 'conceptual') {
        mat = new THREE.MeshStandardMaterial({
          color: resolvedHex,
          roughness: 0.72,
          metalness: 0.05,
          transparent: solidOpacity < 1,
          opacity: solidOpacity,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
          clippingPlanes: activeClips,
          side: THREE.DoubleSide,
        });
      } else {
        // 'realistic' or 'shaded_edges'
        const tex =
          visualStyle3d === 'realistic'
            ? createProceduralSurfaceTexture(preset.textureKind, resolvedHex, Math.min(4, maxAniso))
            : null;
        const useTransmission =
          visualStyle3d === 'realistic' && (preset.transmission || 0) > 0 && !isSoft;
        if (useTransmission) {
          mat = new THREE.MeshPhysicalMaterial({
            color: resolvedHex,
            roughness: preset.roughness,
            metalness: preset.metalness,
            transmission: preset.transmission,
            clearcoat: preset.clearcoat || 0,
            ior: 1.5,
            thickness: 1.5,
            transparent: true,
            opacity: preset.opacity ?? 0.5,
            clippingPlanes: activeClips,
          });
        } else {
          const isGlassFallback = (preset.transmission || 0) > 0;
          const finalOpacity = isGlassFallback ? (preset.opacity ?? 0.36) * solidOpacity : solidOpacity;
          mat = new THREE.MeshStandardMaterial({
            color: tex ? '#ffffff' : resolvedHex,
            map: tex || null,
            roughness: preset.roughness,
            metalness: preset.metalness,
            transparent: finalOpacity < 1,
            opacity: finalOpacity,
            polygonOffset: showEdges || visualStyle3d === 'shaded_edges',
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1,
            clippingPlanes: activeClips,
            side: THREE.DoubleSide,
          });
        }
      }

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(cadToThreePos(solid.position));
      mesh.rotation.copy(cadRotationToThreeEuler(solid.rotation));
      mesh.scale.set(solid.scale.x || 1, solid.scale.z || 1, solid.scale.y || 1);
      mesh.castShadow = !isSoft && visualStyle3d !== 'wireframe_3d' && visualStyle3d !== 'xray_3d';
      mesh.receiveShadow = !isSoft;
      mesh.userData = { solidId: solid.id };

      const needsEdges =
        isSelected ||
        showEdges ||
        visualStyle3d === 'shaded_edges' ||
        visualStyle3d === 'conceptual' ||
        visualStyle3d === 'hidden_3d' ||
        visualStyle3d === 'xray_3d';

      if (needsEdges && visualStyle3d !== 'wireframe_3d') {
        const edgesGeo = new THREE.EdgesGeometry(geo, 26);
        const edgeMat = new THREE.LineBasicMaterial({
          color: isSelected ? '#38bdf8' : visualStyle3d === 'hidden_3d' ? '#e2e8f0' : '#0b0e14',
          transparent: !isSelected,
          opacity: isSelected ? 1 : visualStyle3d === 'xray_3d' ? 0.85 : 0.72,
          clippingPlanes: activeClips,
        });
        const edgeLines = new THREE.LineSegments(edgesGeo, edgeMat);
        mesh.add(edgeLines);
      }

      solidsGroup.add(mesh);
      solidMeshMapRef.current.set(solid.id, mesh);

      if (isSelected && !solid.locked && !layer?.locked && !firstSelectedUnlockedMesh) {
        firstSelectedUnlockedMesh = mesh;
      }
    }

    if (sectionPlane.enabled) {
      const planeSize = Math.max(40, bounds.radius * 2.2);
      const helperGeo = new THREE.PlaneGeometry(planeSize, planeSize);
      const helperMat = new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const helperMesh = new THREE.Mesh(helperGeo, helperMat);
      helperMesh.userData = { isSectionHelper: true };
      const borderGeo = new THREE.EdgesGeometry(helperGeo);
      const borderMat = new THREE.LineBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.7 });
      const borderLines = new THREE.LineSegments(borderGeo, borderMat);
      helperMesh.add(borderLines);

      if (sectionPlane.axis === 'x') {
        helperMesh.rotation.y = Math.PI / 2;
        helperMesh.position.set(bounds.center.x + sectionPlane.offset, bounds.center.y, bounds.center.z);
      } else if (sectionPlane.axis === 'y') {
        helperMesh.position.set(bounds.center.x, bounds.center.y, bounds.center.z - sectionPlane.offset);
      } else {
        helperMesh.rotation.x = Math.PI / 2;
        helperMesh.position.set(bounds.center.x, Math.max(0, bounds.center.y + sectionPlane.offset), bounds.center.z);
      }
      solidsGroup.add(helperMesh);
    }

    if (firstSelectedUnlockedMesh) {
      transform.attach(firstSelectedUnlockedMesh);
      transform.getHelper().visible = true;
    } else {
      transform.detach();
      transform.getHelper().visible = false;
    }

    scheduleRender();
  }, [
    doc.solids3d,
    doc.layers,
    selectedSolidIds,
    visualStyle3d,
    showEdges,
    sectionPlane,
    scheduleRender,
  ]);

  const solidCount = useMemo(() => (doc.solids3d || []).length, [doc.solids3d]);
  const cogoCount = doc.cogoPoints?.length || 0;
  const alignmentCount = doc.civilAlignments?.length || 0;
  const sectionRange = useMemo(
    () => Math.max(150, Math.ceil(computeSceneBounds(doc).radius * 1.15)),
    [doc.entities, doc.solids3d]
  );

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-[#081323] select-none">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left In-Canvas AutoCAD Viewport Controls: [-][SW Isometric][Realistic] */}
      <InCanvasViewportControls
        mode="3d"
        moduleMode={isSplitPane ? 'split' : '3d'}
        viewLabel={activePresetLabel}
        visualStyleLabel={
          isWorld3dWorkspace && visualStyle3d === 'wireframe_3d'
            ? '2D Wireframe'
            : STYLE_3D_OPTIONS.find((s) => s.id === visualStyle3d)?.label || 'Realistic'
        }
        visualStyle2d={doc.settings.visualStyle || '2d_wireframe'}
        visualStyle3d={visualStyle3d}
        projection3d={projection3d}
        visibleCube={doc.settings.viewCubeVisible !== false}
        visibleNavBar={doc.settings.navBarVisible !== false}
        isSplitPane={isSplitPane}
        onChangeModuleMode={onSwitchModuleMode}
        onSelectViewPreset={(preset) => applyViewPreset(preset)}
        onSelectVisualStyle2d={(style2d) => {
          onSelectVisualStyle2d?.(style2d);
          if (!isSplitPane && onSwitchModuleMode) {
            onSwitchModuleMode('2d');
          }
        }}
        onSelectVisualStyle3d={onVisualStyle3dChange}
        onProjection3dChange={onProjection3dChange}
        onToggleViewCube={onToggleViewCube}
        onToggleNavBar={onToggleNavBar}
        onOpenMultiViewport={onOpenMultiViewport}
        onOpenNamedViews={onOpenNamedViews}
        onOpenVisualStyles={onOpenVisualStyles}
        onZoomExtents={() =>
          applyViewPreset(isWorld3dWorkspace && visualStyle3d === 'wireframe_3d' ? 'top' : 'sw_iso')
        }
      />

      {/* Civil 3D Terrain Surface Elevation Probe (live cursor readout on TIN hover) */}
      {terrainProbe && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-10 pointer-events-none bg-[#071120]/95 border border-[#1b3456] rounded px-2.5 py-1 text-[10.5px] font-mono-cad text-slate-200 flex items-center gap-2.5 shadow-md">
          <span className="text-emerald-400 font-semibold">TIN</span>
          <span>E: {terrainProbe.easting}</span>
          <span>N: {terrainProbe.northing}</span>
          <span className="text-amber-300 font-semibold">Elev: {terrainProbe.elevation}</span>
          <span className="text-sky-300">Slope: {terrainProbe.slopePct}%</span>
        </div>
      )}

      {/* Compact Non-Occluding 3D World Quick Launch Banner when Terrain/Corridor are empty */}
      {isWorld3dWorkspace && cogoCount === 0 && alignmentCount === 0 && (
        <div className="absolute top-11 left-1/2 -translate-x-1/2 z-10 bg-[#071120]/95 border border-sky-500/45 rounded px-3 py-1.5 flex items-center gap-2.5 shadow-lg max-w-[92%]">
          <span className="text-[11px] text-slate-200 whitespace-nowrap">
            <strong className="text-sky-300">3D World</strong> ready — no TIN surface or alignment yet.
          </span>
          <button
            type="button"
            onClick={() => onRunCommand('SAMPLE_WORLD3D')}
            className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-medium whitespace-nowrap"
          >
            Load Sample Civil 3D Corridor & Terrain
          </button>
          <button
            type="button"
            onClick={() => onRunCommand('COGOIMPORT')}
            className="px-2 py-0.5 rounded bg-[#0e2036] hover:bg-[#132844] border border-[#3a475f] text-slate-200 text-[10.5px] whitespace-nowrap"
          >
            Import COGO CSV
          </button>
        </div>
      )}

      {/* Top-Right Authentic AutoCAD ViewCube + Live Compass Ring + WCS Selector */}
      {doc.settings.viewCubeVisible !== false && (
        <div className="absolute top-2.5 right-2.5 z-10 flex flex-col items-end gap-1.5">
          <AutoCadViewCube
            activeFaceLabel={
              activePresetLabel === 'SW Isometric' ||
              activePresetLabel === 'SE Isometric' ||
              activePresetLabel === 'NE Isometric' ||
              activePresetLabel === 'NW Isometric'
                ? 'ISO'
                : activePresetLabel.toUpperCase()
            }
            compassRotationDeg={compassDeg}
            ucsAngle={doc.settings.ucsAngle || 0}
            projection3d={projection3d}
            onProjection3dChange={onProjection3dChange}
            onHome={() => applyViewPreset('sw_iso')}
            onRotateView={rotateCameraAzimuth}
            onSelectViewPreset={(preset) => applyViewPreset(preset)}
            onCardinalAction={(dir) => {
              if (dir === 'N') applyViewPreset('back');
              if (dir === 'S') applyViewPreset('front');
              if (dir === 'E') applyViewPreset('right');
              if (dir === 'W') applyViewPreset('left');
            }}
            onSetWcsWorld={() => {
              onSetWcsWorld?.();
              applyViewPreset('sw_iso');
            }}
            onRotateUcs={onRotateUcs}
            onOpenNamedViews={() => onOpenNamedViews?.()}
          />
          <div className="text-[10px] font-mono-cad text-slate-400 pr-0.5 text-right">
            {solidCount} {solidCount === 1 ? 'Solid' : 'Solids'}
            {(cogoCount > 0 || alignmentCount > 0) && (
              <span className="text-emerald-400"> · {cogoCount} COGO · {alignmentCount} Align</span>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Center Collapsible 3D Workbench HUD (no backdrop-blur over WebGL) */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 max-w-[96%]">
        <div className="bg-[#071120]/95 border border-[#1b3456] rounded shadow-xl px-2.5 py-1.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDockExpanded((v) => !v)}
                className="px-1.5 py-0.5 rounded bg-[#0a1728] hover:bg-[#132844] text-[10px] text-sky-300 border border-[#1b3456]"
              >
                {dockExpanded ? 'Hide 3D Bar' : 'Show 3D Bar'}
              </button>
              <span className="text-[10px] text-slate-400 hidden sm:inline">
                Left Drag: Orbit · Right Drag: Pan · Wheel: Zoom · Click Solid: Select (Shift Multi)
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={visualStyle3d}
                onChange={(e) => onVisualStyle3dChange(e.target.value as Cad3DVisualStyle)}
                className="bg-[#0a1728] border border-[#1b3456] rounded px-1.5 py-0.5 text-[11px] text-slate-200 focus:outline-none focus:border-sky-500"
                title="3D Visual Style"
              >
                {VISUAL_STYLE_OPTIONS.map((vs) => (
                  <option key={vs.id} value={vs.id}>
                    {vs.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onToggle2dUnderlay}
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  show2dUnderlay
                    ? 'bg-sky-600/70 border-sky-400 text-white'
                    : 'bg-[#0a1728] border-[#1b3456] text-slate-400'
                }`}
                title="Show 2D Drawing Underlay on Z=0 Ground Plane"
              >
                2D Plan
              </button>
              <button
                type="button"
                onClick={onToggleEdges}
                className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                  showEdges
                    ? 'bg-sky-600/70 border-sky-400 text-white'
                    : 'bg-[#0a1728] border-[#1b3456] text-slate-400'
                }`}
                title="Show Solid Edge Creases"
              >
                Edges
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !isTurntableActive;
                  setLocalTurntable(next);
                  onContinuousOrbitChange?.(next);
                }}
                aria-pressed={isTurntableActive}
                className={`px-1.5 py-0.5 rounded text-[10px] border transition-colors ${
                  isTurntableActive
                    ? 'bg-sky-600/75 border-sky-400 text-white'
                    : 'bg-[#0a1728] border-[#1b3456] text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle 360° Turntable Orbit"
              >
                Orbit
              </button>
            </div>
          </div>

          {dockExpanded && (
            <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[#1b3456] cad-anim-panel">
              {/* Primitives Quick Add */}
              {(['BOX', 'CYLINDER', 'CONE', 'SPHERE', 'PYRAMID', 'WEDGE', 'TORUS', 'HELIX'] as CadCommandId[]).map(
                (cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => onRunCommand(cmd)}
                    className="flex items-center gap-1 px-1.5 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[10px] text-slate-200"
                    title={`Create 3D ${cmd}`}
                  >
                    <CadToolIcon command={cmd} size={13} />
                    <span>{cmd.charAt(0) + cmd.slice(1).toLowerCase()}</span>
                  </button>
                )
              )}

              <span className="h-4 w-px bg-[#132844] mx-0.5" />

              {/* Transform Gizmo Modes */}
              {(
                [
                  { id: 'translate', cmd: '3DMOVE', label: 'Move' },
                  { id: 'rotate', cmd: '3DROTATE', label: 'Rotate' },
                  { id: 'scale', cmd: '3DSCALE', label: 'Scale' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onTransformModeChange(g.id)}
                  className={`flex items-center gap-1 px-1.5 py-1 rounded border text-[10px] ${
                    transformMode === g.id
                      ? 'bg-amber-600/80 border-amber-400 text-white'
                      : 'bg-[#0a1728] border-[#1b3456] text-slate-300 hover:bg-[#0e2036]'
                  }`}
                  title={`3D ${g.label} Gizmo`}
                >
                  <CadToolIcon command={g.cmd} size={13} />
                  <span>{g.label}</span>
                </button>
              ))}

              <span className="h-4 w-px bg-[#132844] mx-0.5" />

              {/* 2D -> 3D + CSG Actions */}
              <button
                type="button"
                onClick={() => onRunCommand('3DPLAN')}
                className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-700/70 hover:bg-emerald-600/80 border border-emerald-500 text-[10px] text-white font-medium"
                title="Automatically build 3D model from 2D Plan entities"
              >
                <CadToolIcon command="3DPLAN" size={13} />
                <span>2D→3D Plan</span>
              </button>
              {(['EXTRUDE', 'UNION', 'SUBTRACT', 'INTERSECT'] as CadCommandId[]).map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => onRunCommand(cmd)}
                  className="flex items-center gap-1 px-1.5 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[10px] text-slate-200"
                  title={cmd}
                >
                  <CadToolIcon command={cmd} size={13} />
                  <span>{cmd.charAt(0) + cmd.slice(1).toLowerCase()}</span>
                </button>
              ))}

              {isWorld3dWorkspace && (
                <>
                  <span className="h-4 w-px bg-[#132844] mx-0.5" />
                  <button
                    type="button"
                    onClick={() => onRunCommand('TIN_SURFACE')}
                    className="flex items-center gap-1 px-1.5 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[10px] text-emerald-300"
                    title="Toggle Civil 3D TIN Surface"
                  >
                    <CadToolIcon command="TIN_SURFACE" size={13} />
                    <span>TIN</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRunCommand('CORRIDOR_3D')}
                    className="flex items-center gap-1 px-1.5 py-1 rounded bg-[#0a1728] hover:bg-[#132844] border border-[#1b3456] text-[10px] text-sky-300"
                    title="Toggle 3D Civil Corridor"
                  >
                    <CadToolIcon command="CORRIDOR_3D" size={13} />
                    <span>Corridor</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRunCommand('SAMPLE_WORLD3D')}
                    className="flex items-center gap-1 px-1.5 py-1 rounded bg-emerald-800/70 hover:bg-emerald-700 border border-emerald-500/70 text-[10px] text-white"
                    title="Load Sample Civil 3D Terrain & Railway Corridor"
                  >
                    <CadToolIcon command="SAMPLE_WORLD3D" size={13} />
                    <span>3D Site</span>
                  </button>
                </>
              )}

              <span className="h-4 w-px bg-[#132844] mx-0.5" />

              {/* Live Section Plane Controls */}
              <button
                type="button"
                onClick={() =>
                  onSectionPlaneChange({ ...sectionPlane, enabled: !sectionPlane.enabled })
                }
                className={`flex items-center gap-1 px-1.5 py-1 rounded border text-[10px] ${
                  sectionPlane.enabled
                    ? 'bg-rose-600/80 border-rose-400 text-white'
                    : 'bg-[#0a1728] border-[#1b3456] text-slate-300 hover:bg-[#0e2036]'
                }`}
                title="Toggle Live 3D Cross-Section Plane"
              >
                <CadToolIcon command="SECTIONPLANE" size={13} />
                <span>Section</span>
              </button>
              {sectionPlane.enabled && (
                <div className="flex items-center gap-1 pl-1 cad-anim-menu">
                  <select
                    value={sectionPlane.axis}
                    onChange={(e) =>
                      onSectionPlaneChange({
                        ...sectionPlane,
                        axis: e.target.value as 'x' | 'y' | 'z',
                      })
                    }
                    className="bg-[#0a1728] border border-[#1b3456] rounded px-1 py-0.5 text-[10px] text-slate-200"
                  >
                    <option value="z">Z-Cut</option>
                    <option value="x">X-Cut</option>
                    <option value="y">Y-Cut</option>
                  </select>
                  <input
                    type="range"
                    min={-sectionRange}
                    max={sectionRange}
                    step={Math.max(1, Math.round(sectionRange / 150))}
                    value={Math.max(-sectionRange, Math.min(sectionRange, sectionPlane.offset))}
                    onChange={(e) =>
                      onSectionPlaneChange({ ...sectionPlane, offset: Number(e.target.value) })
                    }
                    className="w-20 accent-amber-400"
                    title={`Section Cut Offset (±${sectionRange})`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onSectionPlaneChange({ ...sectionPlane, flipped: !sectionPlane.flipped })
                    }
                    className="px-1.5 py-0.5 rounded bg-[#0a1728] border border-[#1b3456] text-[10px] text-slate-300 hover:text-white"
                  >
                    Flip
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* WebGL Context Lost Banner */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#071120]/95 text-slate-200 text-xs">
          3D Graphics context paused — restoring viewport...
        </div>
      )}
    </div>
  );
};
