import axiosConfig from "../api/axios.config";

export type BoundaryLevel = "region" | "district" | "commune" | "fokontany";

export type BoundaryGeometry = {
  type: string;
  coordinates?: unknown;
  geometries?: BoundaryGeometry[];
};

export type BoundaryFeature = {
  type: "Feature";
  geometry: BoundaryGeometry;
  properties: { level: BoundaryLevel; id: string };
};

const ENDPOINTS: Record<BoundaryLevel, string> = {
  region: "/serviceterritoire-v2/regions",
  district: "/serviceterritoire-v2/districts",
  commune: "/serviceterritoire-v2/communes",
  fokontany: "/serviceterritoire-v2/fokotanys",
};

// L'endpoint /{id}/form n'est pas exposé pour les fokontanys (APIs dispo: /commune/{id}, /district/{id}, /region/{id}, /).
const FORM_SUPPORTED: Record<BoundaryLevel, boolean> = {
  region: true,
  district: true,
  commune: true,
  fokontany: false,
};

const SUPPORTED_GEOMETRIES = [
  "Polygon",
  "MultiPolygon",
  "LineString",
  "MultiLineString",
  "Point",
  "MultiPoint",
  "GeometryCollection",
];

const cache = new Map<string, BoundaryFeature | null>();
const pending = new Map<string, Promise<BoundaryFeature | null>>();
const missingCache = new Map<string, number>();
const MISSING_TTL_MS = 30_000;

const toFeature = (data: unknown, level: BoundaryLevel, id: string): BoundaryFeature | null => {
  if (!data || typeof data !== "object") return null;

  const source = data as Record<string, unknown>;
  const geometry = (source.geometry ??
    source.geojson ??
    source.shape ??
    source.geom ??
    source) as BoundaryGeometry | null;

  if (!geometry || typeof geometry.type !== "string") return null;
  if (!SUPPORTED_GEOMETRIES.includes(geometry.type)) return null;
  if (!Array.isArray(geometry.coordinates) && !Array.isArray(geometry.geometries)) return null;

  return {
    type: "Feature",
    geometry,
    properties: { level, id },
  };
};

/**
 * Récupère la géométrie administrative depuis le gateway territorial.
 * Les réponses sont mises en cache pour éviter les requêtes redondantes.
 */
export const fetchBoundaryGeometry = async (
  level: BoundaryLevel,
  id: string | number
): Promise<BoundaryFeature | null> => {
  const identifier = String(id ?? "").trim();
  if (!identifier) return null;
  if (!FORM_SUPPORTED[level]) return null;

  const key = `${level}:${identifier}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const lastMiss = missingCache.get(key);
  if (lastMiss && Date.now() - lastMiss < MISSING_TTL_MS) return null;

  const inFlight = pending.get(key);
  if (inFlight) return inFlight;

  const request = (async () => {
    try {
      const response = await axiosConfig.get(
        `${ENDPOINTS[level]}/${encodeURIComponent(identifier)}/form`
      );
      const feature = toFeature(response.data, level, identifier);
      if (feature) {
        cache.set(key, feature);
        missingCache.delete(key);
        return feature;
      }
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status !== 404) {
        console.warn(`[boundary] Géométrie indisponible (${level} ${identifier}):`, error);
      }
    }

    cache.set(key, null);
    missingCache.set(key, Date.now());
    return null;
  })().finally(() => pending.delete(key));

  pending.set(key, request);
  return request;
};
