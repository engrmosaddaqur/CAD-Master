/**
 * CAD Master — Phase 1 Read-Only 2D DWG/DXF Viewer Data Model.
 * Strictly decoupled from the parser implementation and UI framework.
 */

export interface ViewerPoint {
  x: number;
  y: number;
}

export interface ViewerBBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ViewerCamera {
  centerX: number;
  centerY: number;
  zoom: number; // CSS pixels per world unit
}

export interface ViewerLayer {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly visible: boolean;
  readonly entityCount: number;
}

export type ViewerEntity =
  | {
      readonly id: string;
      readonly type: 'line';
      readonly layerId: string;
      readonly color?: string;
      readonly p1: ViewerPoint;
      readonly p2: ViewerPoint;
      readonly dashed?: boolean;
      readonly excludeFromBBox?: boolean;
    }
  | {
      readonly id: string;
      readonly type: 'polyline';
      readonly layerId: string;
      readonly color?: string;
      readonly points: readonly ViewerPoint[];
      readonly closed: boolean;
      readonly dashed?: boolean;
      readonly fillColor?: string;
      readonly fillAlpha?: number;
      readonly holes?: readonly (readonly ViewerPoint[])[];
      readonly excludeFromBBox?: boolean;
    }
  | {
      readonly id: string;
      readonly type: 'circle';
      readonly layerId: string;
      readonly color?: string;
      readonly center: ViewerPoint;
      readonly radius: number;
      readonly dashed?: boolean;
    }
  | {
      readonly id: string;
      readonly type: 'arc';
      readonly layerId: string;
      readonly color?: string;
      readonly center: ViewerPoint;
      readonly radius: number;
      readonly startAngle: number; // radians
      readonly endAngle: number; // radians
      readonly ccw: boolean;
      readonly dashed?: boolean;
    }
  | {
      readonly id: string;
      readonly type: 'ellipse';
      readonly layerId: string;
      readonly color?: string;
      readonly center: ViewerPoint;
      readonly rx: number;
      readonly ry: number;
      readonly rotation: number;
    }
  | {
      readonly id: string;
      readonly type: 'text';
      readonly layerId: string;
      readonly color?: string;
      readonly position: ViewerPoint;
      readonly height: number;
      readonly rotation: number;
      readonly content: string;
    }
  | {
      readonly id: string;
      readonly type: 'point';
      readonly layerId: string;
      readonly color?: string;
      readonly position: ViewerPoint;
    };

export interface ViewerDocument {
  readonly id: string;
  readonly filename: string;
  readonly format: 'dwg' | 'dxf' | 'sample';
  readonly dwgVersion?: string;
  readonly byteSize: number;
  readonly sha256: string;
  readonly readOnly: true;
  readonly units: string;
  readonly layers: readonly ViewerLayer[];
  readonly entities: readonly ViewerEntity[];
  readonly bbox: ViewerBBox | null;
  readonly warnings: readonly string[];
  readonly parsedVia: 'worker' | 'main' | 'sample';
  readonly parseDurationMs: number;
}

export type ViewerSnapKind = 'endpoint' | 'midpoint' | 'center';

export interface ViewerSnapConfig {
  endpoint: boolean;
  midpoint: boolean;
  center: boolean;
}

export interface ViewerSnapResult {
  point: ViewerPoint;
  kind: ViewerSnapKind;
  entityId: string;
  distance: number;
}

export type ViewerToolMode = 'pan' | 'measure_distance' | 'measure_area';

export interface ViewerMeasurement {
  id: string;
  kind: 'distance' | 'area';
  points: ViewerPoint[];
  totalLength: number;
  segmentLengths: number[];
  dx: number;
  dy: number;
  angleDeg: number;
  area: number;
  perimeter: number;
}

export interface ViewerParseProgress {
  stage: 'reading' | 'wasm' | 'converting' | 'mapping' | 'done';
  label: string;
  percent: number;
}
