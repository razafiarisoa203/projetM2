// Voie publique la plus proche (OpenStreetMap / Overpass) pour orienter la façade
// de la parcelle du croquis : la façade est rendue parallèle à la route et tournée vers elle.
//
// Ne lève jamais : renvoie null si aucune route n'est trouvée ou si Overpass ne répond pas
// (le croquis garde alors l'orientation par défaut).

import type { GeoPoint } from "./croquisMap";

export interface RoadInfo {
  /** Distance (m) du point du terrain à la route la plus proche */
  dist: number;
  /** Rotation (rad) à appliquer à la parcelle pour que sa façade (normale = vers le bas) regarde la route */
  theta: number;
  name?: string;
  kind?: string;
}

const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const TIMEOUT_MS = 4500; // optimisé : 4,5 s max

/** Cache session pour éviter de rappeler Overpass pour le même point */
const roadCache = new Map<string, RoadInfo | null>();

// Voies non carrossables : ignorées
const IGNORED = new Set([
  "footway", "path", "steps", "cycleway", "pedestrian", "corridor",
  "bridleway", "proposed", "construction", "platform",
]);

type OverpassWay = {
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
};

/**
 * Choisit la route la plus proche dans une liste de voies Overpass (avec géométrie).
 * Repère local en mètres : x = est, y = sud (comme l'écran), origine = point du terrain.
 */
export function pickNearestRoad(
  geo: GeoPoint,
  ways: OverpassWay[],
  maxDist = 100
): RoadInfo | null {
  const kx = 111320 * Math.cos((geo.lat * Math.PI) / 180);
  const ky = 110574;
  const toXY = (p: { lat: number; lon: number }): [number, number] => [
    (p.lon - geo.lon) * kx,
    -(p.lat - geo.lat) * ky,
  ];

  let best: { dist: number; near: [number, number]; dir: [number, number]; way: OverpassWay } | null =
    null;
  for (const way of ways || []) {
    const kind = way.tags?.highway;
    if (!kind || IGNORED.has(kind) || !way.geometry || way.geometry.length < 2) continue;
    const pts = way.geometry.map(toXY);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-9) continue;
      const t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / len2)); // projection de l'origine
      const nx = ax + dx * t;
      const ny = ay + dy * t;
      const dist = Math.hypot(nx, ny);
      if (!best || dist < best.dist) {
        const len = Math.sqrt(len2);
        best = { dist, near: [nx, ny], dir: [dx / len, dy / len], way };
      }
    }
  }
  if (!best || best.dist > maxDist) return null;

  // Normale à la route, orientée du terrain vers la route
  let n: [number, number] = [-best.dir[1], best.dir[0]];
  if (n[0] * best.near[0] + n[1] * best.near[1] < 0) n = [-n[0], -n[1]];
  if (best.dist < 0.5) n = [0, 1]; // point sur la route : orientation par défaut
  // Façade = normale (0, 1) avant rotation → R(θ)(0,1) = (−sinθ, cosθ) = n
  const theta = Math.atan2(-n[0], n[1]);
  return { dist: best.dist, theta, name: best.way.tags?.name, kind: best.way.tags?.highway };
}

const defaultFetchJson = async (url: string) => {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => ctrl?.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl?.signal });
    if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

export async function fetchNearestRoad(
  geo: GeoPoint | null,
  opts: { radius?: number; fetchJson?: (url: string) => Promise<any> } = {}
): Promise<RoadInfo | null> {
  if (!geo) return null;
  const radius = opts.radius ?? 100;
  const cacheKey = `${geo.lat.toFixed(5)}_${geo.lon.toFixed(5)}_${radius}`;
  if (roadCache.has(cacheKey)) return roadCache.get(cacheKey)!;
  const fetchJson = opts.fetchJson ?? defaultFetchJson;
  // timeout Overpass aligné sur TIMEOUT_MS
  const query = `[out:json][timeout:5];way(around:${radius},${geo.lat},${geo.lon})["highway"];out tags geom;`;
  for (const base of OVERPASS_URLS) {
    try {
      const json = await fetchJson(`${base}?data=${encodeURIComponent(query)}`);
      const result = pickNearestRoad(geo, json?.elements ?? [], radius);
      roadCache.set(cacheKey, result);
      return result;
    } catch (e) {
      console.warn("[croquis] Overpass indisponible:", base, e);
    }
  }
  roadCache.set(cacheKey, null);
  return null;
}
