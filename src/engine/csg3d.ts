import * as THREE from 'three';
import type { Solid3DSerializedMesh } from './types';

const EPSILON = 1e-4;

class CsgVertex {
  pos: THREE.Vector3;
  normal: THREE.Vector3;

  constructor(pos: THREE.Vector3, normal: THREE.Vector3) {
    this.pos = pos.clone();
    this.normal = normal.clone();
  }

  clone(): CsgVertex {
    return new CsgVertex(this.pos, this.normal);
  }

  flip(): void {
    this.normal.negate();
  }

  interpolate(other: CsgVertex, t: number): CsgVertex {
    return new CsgVertex(
      this.pos.clone().lerp(other.pos, t),
      this.normal.clone().lerp(other.normal, t).normalize()
    );
  }
}

class CsgPlane {
  normal: THREE.Vector3;
  w: number;

  constructor(normal: THREE.Vector3, w: number) {
    this.normal = normal.clone();
    this.w = w;
  }

  static fromPoints(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): CsgPlane | null {
    const ab = b.clone().sub(a);
    const ac = c.clone().sub(a);
    const n = ab.cross(ac);
    const len = n.length();
    if (len < 1e-9) return null;
    n.divideScalar(len);
    return new CsgPlane(n, n.dot(a));
  }

  clone(): CsgPlane {
    return new CsgPlane(this.normal, this.w);
  }

  flip(): void {
    this.normal.negate();
    this.w = -this.w;
  }

  splitPolygon(
    polygon: CsgPolygon,
    coplanarFront: CsgPolygon[],
    coplanarBack: CsgPolygon[],
    front: CsgPolygon[],
    back: CsgPolygon[]
  ): void {
    const COPLANAR = 0;
    const FRONT = 1;
    const BACK = 2;
    const SPANNING = 3;

    let polygonType = 0;
    const types: number[] = [];

    for (let i = 0; i < polygon.vertices.length; i++) {
      const t = this.normal.dot(polygon.vertices[i].pos) - this.w;
      const type = t < -EPSILON ? BACK : t > EPSILON ? FRONT : COPLANAR;
      polygonType |= type;
      types.push(type);
    }

    switch (polygonType) {
      case COPLANAR: {
        if (this.normal.dot(polygon.plane.normal) > 0) {
          coplanarFront.push(polygon);
        } else {
          coplanarBack.push(polygon);
        }
        break;
      }
      case FRONT:
        front.push(polygon);
        break;
      case BACK:
        back.push(polygon);
        break;
      case SPANNING: {
        const f: CsgVertex[] = [];
        const b: CsgVertex[] = [];
        for (let i = 0; i < polygon.vertices.length; i++) {
          const j = (i + 1) % polygon.vertices.length;
          const ti = types[i];
          const tj = types[j];
          const vi = polygon.vertices[i];
          const vj = polygon.vertices[j];
          if (ti !== BACK) f.push(vi);
          if (ti !== FRONT) b.push(ti !== BACK ? vi.clone() : vi);
          if ((ti | tj) === SPANNING) {
            const denom = this.normal.dot(vj.pos.clone().sub(vi.pos));
            const t = Math.abs(denom) > 1e-10 ? (this.w - this.normal.dot(vi.pos)) / denom : 0.5;
            const v = vi.interpolate(vj, Math.max(0, Math.min(1, t)));
            f.push(v);
            b.push(v.clone());
          }
        }
        if (f.length >= 3) front.push(new CsgPolygon(f, polygon.plane));
        if (b.length >= 3) back.push(new CsgPolygon(b, polygon.plane));
        break;
      }
    }
  }
}

class CsgPolygon {
  vertices: CsgVertex[];
  plane: CsgPlane;

  constructor(vertices: CsgVertex[], plane?: CsgPlane) {
    this.vertices = vertices;
    const computed = plane ? plane.clone() : CsgPlane.fromPoints(vertices[0].pos, vertices[1].pos, vertices[2].pos);
    this.plane = computed || new CsgPlane(new THREE.Vector3(0, 1, 0), 0);
  }

  clone(): CsgPolygon {
    return new CsgPolygon(
      this.vertices.map((v) => v.clone()),
      this.plane
    );
  }

  flip(): void {
    this.vertices.reverse().forEach((v) => v.flip());
    this.plane.flip();
  }
}

class CsgNode {
  plane: CsgPlane | null = null;
  front: CsgNode | null = null;
  back: CsgNode | null = null;
  polygons: CsgPolygon[] = [];

  constructor(polygons?: CsgPolygon[]) {
    if (polygons && polygons.length > 0) {
      this.build(polygons);
    }
  }

  clone(): CsgNode {
    const node = new CsgNode();
    node.plane = this.plane ? this.plane.clone() : null;
    node.front = this.front ? this.front.clone() : null;
    node.back = this.back ? this.back.clone() : null;
    node.polygons = this.polygons.map((p) => p.clone());
    return node;
  }

  invert(): void {
    for (let i = 0; i < this.polygons.length; i++) {
      this.polygons[i].flip();
    }
    if (this.plane) this.plane.flip();
    if (this.front) this.front.invert();
    if (this.back) this.back.invert();
    const tmp = this.front;
    this.front = this.back;
    this.back = tmp;
  }

  clipPolygons(polygons: CsgPolygon[]): CsgPolygon[] {
    if (!this.plane) return polygons.slice();
    let front: CsgPolygon[] = [];
    let back: CsgPolygon[] = [];
    for (let i = 0; i < polygons.length; i++) {
      this.plane.splitPolygon(polygons[i], front, back, front, back);
    }
    if (this.front) front = this.front.clipPolygons(front);
    if (this.back) back = this.back.clipPolygons(back);
    else back = [];
    return front.concat(back);
  }

  clipTo(bsp: CsgNode): void {
    this.polygons = bsp.clipPolygons(this.polygons);
    if (this.front) this.front.clipTo(bsp);
    if (this.back) this.back.clipTo(bsp);
  }

  allPolygons(): CsgPolygon[] {
    let polygons = this.polygons.slice();
    if (this.front) polygons = polygons.concat(this.front.allPolygons());
    if (this.back) polygons = polygons.concat(this.back.allPolygons());
    return polygons;
  }

  build(polygons: CsgPolygon[]): void {
    if (polygons.length === 0) return;
    if (!this.plane) this.plane = polygons[0].plane.clone();
    const front: CsgPolygon[] = [];
    const back: CsgPolygon[] = [];
    for (let i = 0; i < polygons.length; i++) {
      this.plane.splitPolygon(polygons[i], this.polygons, this.polygons, front, back);
    }
    if (front.length > 0) {
      if (!this.front) this.front = new CsgNode();
      this.front.build(front);
    }
    if (back.length > 0) {
      if (!this.back) this.back = new CsgNode();
      this.back.build(back);
    }
  }
}

function bufferGeometryToPolygons(geo: THREE.BufferGeometry): CsgPolygon[] {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  const posAttr = nonIndexed.getAttribute('position');
  if (!posAttr) return [];
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  const normAttr = nonIndexed.getAttribute('normal');
  const polygons: CsgPolygon[] = [];

  for (let i = 0; i + 2 < posAttr.count; i += 3) {
    const a = new THREE.Vector3().fromBufferAttribute(posAttr, i);
    const b = new THREE.Vector3().fromBufferAttribute(posAttr, i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(posAttr, i + 2);
    const plane = CsgPlane.fromPoints(a, b, c);
    if (!plane) continue;

    const na = normAttr ? new THREE.Vector3().fromBufferAttribute(normAttr, i) : plane.normal.clone();
    const nb = normAttr ? new THREE.Vector3().fromBufferAttribute(normAttr, i + 1) : plane.normal.clone();
    const nc = normAttr ? new THREE.Vector3().fromBufferAttribute(normAttr, i + 2) : plane.normal.clone();

    polygons.push(
      new CsgPolygon(
        [new CsgVertex(a, na), new CsgVertex(b, nb), new CsgVertex(c, nc)],
        plane
      )
    );
  }
  if (nonIndexed !== geo) nonIndexed.dispose();
  return polygons;
}

function polygonsToBufferGeometry(polygons: CsgPolygon[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  for (const poly of polygons) {
    for (let i = 2; i < poly.vertices.length; i++) {
      const v0 = poly.vertices[0];
      const v1 = poly.vertices[i - 1];
      const v2 = poly.vertices[i];
      positions.push(
        v0.pos.x, v0.pos.y, v0.pos.z,
        v1.pos.x, v1.pos.y, v1.pos.z,
        v2.pos.x, v2.pos.y, v2.pos.z
      );
      normals.push(
        v0.normal.x, v0.normal.y, v0.normal.z,
        v1.normal.x, v1.normal.y, v1.normal.z,
        v2.normal.x, v2.normal.y, v2.normal.z
      );
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

export function unionGeometries(geoA: THREE.BufferGeometry, geoB: THREE.BufferGeometry): THREE.BufferGeometry {
  const a = new CsgNode(bufferGeometryToPolygons(geoA));
  const b = new CsgNode(bufferGeometryToPolygons(geoB));
  a.clipTo(b);
  b.clipTo(a);
  b.invert();
  b.clipTo(a);
  b.invert();
  a.build(b.allPolygons());
  return polygonsToBufferGeometry(a.allPolygons());
}

export function subtractGeometries(geoA: THREE.BufferGeometry, geoB: THREE.BufferGeometry): THREE.BufferGeometry {
  const a = new CsgNode(bufferGeometryToPolygons(geoA));
  const b = new CsgNode(bufferGeometryToPolygons(geoB));
  a.invert();
  a.clipTo(b);
  b.clipTo(a);
  b.invert();
  b.clipTo(a);
  b.invert();
  a.build(b.allPolygons());
  a.invert();
  return polygonsToBufferGeometry(a.allPolygons());
}

export function intersectGeometries(geoA: THREE.BufferGeometry, geoB: THREE.BufferGeometry): THREE.BufferGeometry {
  const a = new CsgNode(bufferGeometryToPolygons(geoA));
  const b = new CsgNode(bufferGeometryToPolygons(geoB));
  a.invert();
  b.clipTo(a);
  b.invert();
  a.clipTo(b);
  b.clipTo(a);
  a.build(b.allPolygons());
  a.invert();
  return polygonsToBufferGeometry(a.allPolygons());
}

export function serializeBufferGeometry(geo: THREE.BufferGeometry): Solid3DSerializedMesh {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  const posAttr = nonIndexed.getAttribute('position');
  const normAttr = nonIndexed.getAttribute('normal');
  const positions = posAttr ? Array.from(posAttr.array as Float32Array) : [];
  const normals = normAttr ? Array.from(normAttr.array as Float32Array) : [];
  if (nonIndexed !== geo) nonIndexed.dispose();
  return { positions, normals };
}

export function deserializeBufferGeometry(data: Solid3DSerializedMesh): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions || [], 3));
  if (data.normals && data.normals.length === data.positions.length) {
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3));
  } else {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}
