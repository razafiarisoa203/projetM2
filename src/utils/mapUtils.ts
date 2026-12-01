import L from "leaflet";

export type LatLngPoint = { lat: number; lng: number };

const WORLD_RING: [number, number][] = [
  [-180, -90],
  [180, -90],
  [180, 90],
  [-180, 90],
  [-180, -90],
];

type GeoJsonGeometry = {
  type?: string;
  coordinates?: unknown;
  geometries?: GeoJsonGeometry[];
};

type GeoJsonFeature = {
  geometry?: GeoJsonGeometry | null;
  [key: string]: unknown;
};

const toLatLng = (coordinate: unknown): L.LatLngTuple | null => {
  if (!Array.isArray(coordinate) || coordinate.length < 2) return null;
  const lng = Number(coordinate[0]);
  const lat = Number(coordinate[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
};

const collectNested = (value: unknown): L.LatLngTuple[] => {
  if (!Array.isArray(value)) return [];
  const point = toLatLng(value);
  if (point) return [point];
  return value.flatMap((child) => collectNested(child));
};

const collectCoordinates = (geometry?: GeoJsonGeometry | null): L.LatLngTuple[] => {
  if (!geometry) return [];

  if (geometry.type === "GeometryCollection") {
    return (geometry.geometries ?? []).flatMap((child) => collectCoordinates(child));
  }

  return collectNested(geometry.coordinates);
};

/** Calcule les limites de toutes les géométries d'un GeoJSON (Feature ou FeatureCollection). */
export const getBoundsFromGeoJSON = (data: unknown): L.LatLngBounds | null => {
  if (!data || typeof data !== "object") return null;

  const source = data as GeoJsonFeature & {
    type?: string;
    features?: GeoJsonFeature[];
  };

  const features =
    source.type === "FeatureCollection"
      ? (source.features ?? [])
      : [source as GeoJsonFeature];

  const points = features.flatMap((feature) => collectCoordinates(feature.geometry));
  return points.length > 0 ? L.latLngBounds(points) : null;
};

type Position = [number, number];

const isPosition = (value: unknown): value is Position =>
  Array.isArray(value) &&
  value.length >= 2 &&
  Number.isFinite(Number(value[0])) &&
  Number.isFinite(Number(value[1]));

const isPointOnSegment = (point: Position, a: Position, b: Position): boolean => {
  const [px, py] = point;
  const [ax, ay] = a;
  const [bx, by] = b;
  const cross = (py - ay) * (bx - ax) - (px - ax) * (by - ay);
  if (Math.abs(cross) > 1e-10) return false;
  const dot = (px - ax) * (px - bx) + (py - ay) * (py - by);
  return dot <= 1e-10;
};

const isPointInRing = (point: Position, ring: unknown): boolean => {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  const [x, y] = point;
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const pi = ring[i];
    const pj = ring[j];
    if (!isPosition(pi) || !isPosition(pj)) continue;
    const [xi, yi] = pi;
    const [xj, yj] = pj;

    if (isPointOnSegment(point, pj, pi)) return true;

    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 0.0) + xi;
    if (intersects) inside = !inside;
  }

  return inside;
};

const isPointInPolygonCoordinates = (point: Position, coordinates: unknown): boolean => {
  if (!Array.isArray(coordinates) || coordinates.length === 0) return false;
  const [outer, ...holes] = coordinates;
  if (!isPointInRing(point, outer)) return false;
  return !holes.some((hole) => isPointInRing(point, hole));
};

const isPointInGeometry = (point: Position, geometry?: GeoJsonGeometry | null): boolean => {
  if (!geometry || typeof geometry.type !== "string") return false;

  switch (geometry.type) {
    case "Polygon":
      return isPointInPolygonCoordinates(point, geometry.coordinates);
    case "MultiPolygon":
      return Array.isArray(geometry.coordinates)
        ? geometry.coordinates.some((polygon) => isPointInPolygonCoordinates(point, polygon))
        : false;
    case "GeometryCollection":
      return Array.isArray(geometry.geometries)
        ? geometry.geometries.some((child) => isPointInGeometry(point, child))
        : false;
    default:
      return false;
  }
};

const toPosition = (point: LatLngPoint): Position | null => {
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lng, lat];
};

export const isPointInsideBoundary = (
  point: LatLngPoint | null | undefined,
  boundary: unknown
): boolean => {
  if (!point || !boundary || typeof boundary !== "object") return false;
  const position = toPosition(point);
  if (!position) return false;

  const source = boundary as GeoJsonFeature & {
    type?: string;
    features?: GeoJsonFeature[];
    geometry?: GeoJsonGeometry | null;
  };

  if (source.type === "FeatureCollection") {
    return Array.isArray(source.features)
      ? source.features.some((feature) => isPointInGeometry(position, feature.geometry))
      : false;
  }

  if (source.type === "Feature") {
    return isPointInGeometry(position, source.geometry);
  }

  return isPointInGeometry(position, source as GeoJsonGeometry);
};

export const arePointsInsideBoundary = (
  points: LatLngPoint[] | null | undefined,
  boundary: unknown
): boolean => {
  if (!Array.isArray(points) || points.length === 0) return false;
  return points.every((point) => isPointInsideBoundary(point, boundary));
};

const collectPolygonRings = (geometry?: GeoJsonGeometry | null): Position[][][] => {
  if (!geometry || typeof geometry.type !== "string") return [];
  if (geometry.type === "Polygon" && Array.isArray(geometry.coordinates)) {
    return [geometry.coordinates as Position[][]];
  }
  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
    return geometry.coordinates as Position[][][];
  }
  if (geometry.type === "GeometryCollection" && Array.isArray(geometry.geometries)) {
    return geometry.geometries.flatMap((child) => collectPolygonRings(child));
  }
  return [];
};

/** Crée un masque "monde moins territoire" pour flouter/assombrir l'extérieur. */
export const getBoundaryMaskGeoJSON = (
  boundary: unknown
): GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon> | null => {
  if (!boundary || typeof boundary !== "object") return null;
  const source = boundary as GeoJsonFeature & {
    type?: string;
    features?: GeoJsonFeature[];
    geometry?: GeoJsonGeometry | null;
  };

  const geometries =
    source.type === "FeatureCollection" && Array.isArray(source.features)
      ? source.features.map((f) => f.geometry)
      : source.type === "Feature"
        ? [source.geometry]
        : [source as GeoJsonGeometry];

  const holes: Position[][] = [];
  geometries.forEach((geometry) => {
    collectPolygonRings(geometry).forEach((polygon) => {
      const outerRing = polygon[0];
      if (Array.isArray(outerRing) && outerRing.length >= 3) {
        holes.push(outerRing as Position[]);
      }
    });
  });

  if (holes.length === 0) return null;

  return {
    type: "Feature",
    properties: { mask: true },
    geometry: {
      type: "Polygon",
      coordinates: [WORLD_RING, ...holes],
    },
  };
};
