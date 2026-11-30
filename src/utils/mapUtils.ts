import L from "leaflet";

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
