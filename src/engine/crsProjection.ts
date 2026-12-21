import type { CadEntity, DrawingDocument, Point2D } from './types';

export type CrsPresetId =
  | 'EPSG:32645' // UTM Zone 45N
  | 'EPSG:32646' // UTM Zone 46N (Bangladesh East / Dhaka)
  | 'EPSG:3106'  // Gulshan 303 / BTM
  | 'EPSG:3857'  // Web Mercator
  | 'EPSG:32632' // UTM Zone 32N
  | 'EPSG:32618' // UTM Zone 18N
  | 'LOCAL';

export interface CrsDefinition {
  id: CrsPresetId;
  label: string;
  centralMeridianDeg?: number;
  falseEasting?: number;
  falseNorthing?: number;
  scaleFactor?: number;
  hemisphere?: 'N' | 'S';
}

export const CRS_PRESETS: CrsDefinition[] = [
  { id: 'EPSG:32646', label: 'UTM Zone 46N (EPSG:32646)', centralMeridianDeg: 93, falseEasting: 500000, falseNorthing: 0, scaleFactor: 0.9996, hemisphere: 'N' },
  { id: 'EPSG:32645', label: 'UTM Zone 45N (EPSG:32645)', centralMeridianDeg: 87, falseEasting: 500000, falseNorthing: 0, scaleFactor: 0.9996, hemisphere: 'N' },
  { id: 'EPSG:3106', label: 'BTM / Bangladesh TM (EPSG:3106)', centralMeridianDeg: 90, falseEasting: 500000, falseNorthing: -2000000, scaleFactor: 0.9996, hemisphere: 'N' },
  { id: 'EPSG:3857', label: 'Web Mercator (EPSG:3857)' },
  { id: 'EPSG:32632', label: 'UTM Zone 32N (EPSG:32632)', centralMeridianDeg: 9, falseEasting: 500000, falseNorthing: 0, scaleFactor: 0.9996, hemisphere: 'N' },
  { id: 'EPSG:32618', label: 'UTM Zone 18N (EPSG:32618)', centralMeridianDeg: -75, falseEasting: 500000, falseNorthing: 0, scaleFactor: 0.9996, hemisphere: 'N' },
  { id: 'LOCAL', label: 'Local Engineering Grid' },
];

const WGS84_A = 6378137.0;
const WGS84_E2 = 0.00669437999014;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);

function transverseMercatorForward(
  latDeg: number,
  lonDeg: number,
  lon0Deg: number,
  k0: number,
  fe: number,
  fn: number
): { easting: number; northing: number } {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const lon0 = (lon0Deg * Math.PI) / 180;

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = WGS84_EP2 * cosLat * cosLat;
  const A = cosLat * (lon - lon0);

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const M =
    WGS84_A *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * lat -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * lat) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * lat) -
      ((35 * e6) / 3072) * Math.sin(6 * lat));

  const easting =
    fe +
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_EP2) * Math.pow(A, 5)) / 120);

  const northing =
    fn +
    k0 *
      (M +
        N *
          tanLat *
          ((A * A) / 2 +
            ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
            ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_EP2) * Math.pow(A, 6)) / 720));

  return { easting, northing };
}

function transverseMercatorInverse(
  easting: number,
  northing: number,
  lon0Deg: number,
  k0: number,
  fe: number,
  fn: number
): { lat: number; lon: number } {
  const x = easting - fe;
  const y = northing - fn;
  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

  const M = y / k0;
  const mu = M / (WGS84_A * (1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);

  const N1 = WGS84_A / Math.sqrt(1 - e2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = WGS84_EP2 * cosP * cosP;
  const R1 = (WGS84_A * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const D = x / (N1 * k0);

  const latRad =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * WGS84_EP2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * WGS84_EP2 - 3 * C1 * C1) * Math.pow(D, 6)) / 720);

  const lonRad =
    (lon0Deg * Math.PI) / 180 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * WGS84_EP2 + 24 * T1 * T1) * Math.pow(D, 5)) / 120) /
      cosP;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: (lonRad * 180) / Math.PI,
  };
}

export function wgs84ToCrs(
  lat: number,
  lon: number,
  crsId: CrsPresetId
): { easting: number; northing: number } {
  if (crsId === 'EPSG:3857') {
    const x = (lon * Math.PI * WGS84_A) / 180;
    const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
    const y = WGS84_A * Math.log(Math.tan(Math.PI / 4 + (clampedLat * Math.PI) / 360));
    return { easting: x, northing: y };
  }
  const preset = CRS_PRESETS.find((p) => p.id === crsId);
  if (!preset || preset.centralMeridianDeg === undefined) {
    return { easting: lon, northing: lat };
  }
  return transverseMercatorForward(
    lat,
    lon,
    preset.centralMeridianDeg,
    preset.scaleFactor ?? 0.9996,
    preset.falseEasting ?? 500000,
    preset.falseNorthing ?? 0
  );
}

export function crsToWgs84(
  easting: number,
  northing: number,
  crsId: CrsPresetId
): { lat: number; lon: number } {
  if (crsId === 'EPSG:3857') {
    const lon = (easting / WGS84_A) * (180 / Math.PI);
    const lat = (2 * Math.atan(Math.exp(northing / WGS84_A)) - Math.PI / 2) * (180 / Math.PI);
    return { lat, lon };
  }
  const preset = CRS_PRESETS.find((p) => p.id === crsId);
  if (!preset || preset.centralMeridianDeg === undefined) {
    return { lat: northing, lon: easting };
  }
  return transverseMercatorInverse(
    easting,
    northing,
    preset.centralMeridianDeg,
    preset.scaleFactor ?? 0.9996,
    preset.falseEasting ?? 500000,
    preset.falseNorthing ?? 0
  );
}

export function exportEntitiesToGeoJson(doc: DrawingDocument, crsId: CrsPresetId = 'LOCAL'): string {
  const features: Array<Record<string, unknown>> = [];
  const toCoord = (pt: Point2D): [number, number] => {
    if (crsId === 'LOCAL') return [pt.x, pt.y];
    const ll = crsToWgs84(pt.x, pt.y, crsId);
    return [ll.lon, ll.lat];
  };

  for (const e of doc.entities) {
    if (e.type === 'line') {
      features.push({
        type: 'Feature',
        properties: { id: e.id, layer: e.layerId, entityType: e.type },
        geometry: { type: 'LineString', coordinates: [toCoord(e.p1), toCoord(e.p2)] },
      });
    } else if (e.type === 'polyline' && e.points.length >= 2) {
      const coords = e.points.map(toCoord);
      if (e.closed) coords.push(coords[0]);
      features.push({
        type: 'Feature',
        properties: { id: e.id, layer: e.layerId, entityType: e.type, closed: Boolean(e.closed) },
        geometry: e.closed
          ? { type: 'Polygon', coordinates: [coords] }
          : { type: 'LineString', coordinates: coords },
      });
    } else if (e.type === 'point') {
      features.push({
        type: 'Feature',
        properties: { id: e.id, layer: e.layerId, entityType: e.type },
        geometry: { type: 'Point', coordinates: toCoord(e.position) },
      });
    }
  }

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: doc.metadata?.filename || 'CAD_MASTER_Export',
      crs: { type: 'name', properties: { name: crsId === 'LOCAL' ? 'LOCAL' : 'EPSG:4326' } },
      features,
    },
    null,
    2
  );
}

export function importGeoJsonToEntities(rawJson: string, layerId = '0', crsId: CrsPresetId = 'LOCAL'): CadEntity[] {
  const parsed = JSON.parse(rawJson) as { features?: Array<{ geometry?: { type: string; coordinates: unknown } }> };
  const out: CadEntity[] = [];
  const toPt = (coord: number[]): Point2D => {
    if (crsId === 'LOCAL') return { x: Number(coord[0]) || 0, y: Number(coord[1]) || 0 };
    const en = wgs84ToCrs(Number(coord[1]) || 0, Number(coord[0]) || 0, crsId);
    return { x: en.easting, y: en.northing };
  };

  let idx = 1;
  for (const f of parsed.features || []) {
    const g = f.geometry;
    if (!g) continue;
    if (g.type === 'LineString' && Array.isArray(g.coordinates)) {
      const pts = (g.coordinates as number[][]).map(toPt);
      if (pts.length >= 2) {
        out.push({
          id: `geo_${idx++}`,
          type: 'polyline',
          layerId,
          color: '#0d9488',
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          points: pts,
          closed: false,
        });
      }
    } else if (g.type === 'Polygon' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
      const pts = (g.coordinates[0] as number[][]).map(toPt);
      if (pts.length >= 3) {
        out.push({
          id: `geo_${idx++}`,
          type: 'polyline',
          layerId,
          color: '#38bdf8',
          linetype: 'Continuous',
          lineweight: 0.25,
          transparency: 0,
          points: pts,
          closed: true,
        });
      }
    } else if (g.type === 'Point' && Array.isArray(g.coordinates)) {
      out.push({
        id: `geo_${idx++}`,
        type: 'point',
        layerId,
        color: '#f59e0b',
        linetype: 'Continuous',
        lineweight: 0.25,
        transparency: 0,
        position: toPt(g.coordinates as number[]),
      });
    }
  }
  return out;
}
