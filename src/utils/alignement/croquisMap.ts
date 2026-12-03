// Fond de carte OpenStreetMap pour le croquis d'alignement (géoréférencement).
//
// À partir de la longitude / latitude (WGS84) du topo, on télécharge les tuiles
// OSM autour du point, on les assemble sur un canvas et on renvoie une image
// JPEG + l'échelle réelle (mètres par pixel). En cas d'échec (hors ligne,
// coordonnées invalides, tuile refusée…) la fonction renvoie `null` et le
// croquis retombe sur le dessin schématique.
//
// Les tuiles OSM sont servies avec les en-têtes CORS : le navigateur peut les
// lire. Attribution obligatoire : « © OpenStreetMap contributors ».

import { labordeToWgs84, wgs84ToLaborde } from "./laborde";

export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE = 256;
const TIMEOUT_MS = 4500; // optimisé : 4,5 s max

/** Cache session (lat/lon/zoom) pour éviter de re-télécharger les tuiles */
const mapCache = new Map<string, MapBackground | null>();

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface MapBackground {
  dataUrl: string; // JPEG
  mPerPx: number; // mètres réels par pixel de l'image
  widthPx: number;
  heightPx: number;
  zoom: number;
}

const toN = (v: unknown) => {
  const t = String(v ?? "").trim().replace(/\s/g, "").replace(",", ".");
  return t === "" ? NaN : Number(t); // un champ vide n'est pas la coordonnée 0
};

/** Valide un couple lat/lon WGS84 (n'importe où sur le globe : le point est placé tel quel sur OSM) */
export function parseGeo(lat: unknown, lon: unknown): GeoPoint | null {
  const la = toN(lat);
  const lo = toN(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  if (Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
  if (la === 0 && lo === 0) return null; // valeur « vide » classique
  return { lat: la, lon: lo };
}

export interface ResolvedGeo extends GeoPoint {
  /** Coordonnées Laborde Madagascar (mètres, arrondies) */
  x: number;
  y: number;
  /** Format dans lequel l'API a fourni le point */
  source: "wgs84" | "laborde";
}

/**
 * Détermine le point du terrain à partir des champs topo `longitude` (X) et `latitude` (Y).
 *  - degrés (WGS84)  → utilisés tels quels, X/Y Laborde calculés ;
 *  - mètres (Laborde Madagascar, valeurs hors plage des degrés) → convertis en WGS84.
 */
export function resolveGeo(longitude: unknown, latitude: unknown): ResolvedGeo | null {
  const g = parseGeo(latitude, longitude);
  if (g) {
    const l = wgs84ToLaborde(g.lat, g.lon);
    return { ...g, x: Math.round(l.x), y: Math.round(l.y), source: "wgs84" };
  }
  const x = toN(longitude);
  const y = toN(latitude);
  if (Number.isFinite(x) && Number.isFinite(y) && (Math.abs(x) > 180 || Math.abs(y) > 90)) {
    const w = labordeToWgs84(x, y);
    if (Math.abs(w.lat) <= 90 && Math.abs(w.lon) <= 180 && Number.isFinite(w.lat) && Number.isFinite(w.lon)) {
      return { lat: w.lat, lon: w.lon, x: Math.round(x), y: Math.round(y), source: "laborde" };
    }
  }
  return null;
}

/** Zoom adapté à la taille de la parcelle (19 = ~0,27 m/px à l'équateur) */
export function zoomForArea(superficieM2: number): number {
  if (superficieM2 > 50000) return 17;
  if (superficieM2 > 5000) return 18;
  return 19;
}

export const metersPerPixel = (lat: number, zoom: number) =>
  (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

const toWorldPx = (lat: number, lon: number, zoom: number) => {
  const size = TILE * 2 ** zoom;
  const x = ((lon + 180) / 360) * size;
  const s = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * size;
  return { x, y };
};

type Deps = {
  loadTile?: (url: string) => Promise<any>;
  createCanvas?: (w: number, h: number) => any;
};

const defaultLoadTile = (url: string) =>
  new Promise<any>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => reject(new Error("timeout tuile")), TIMEOUT_MS);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`tuile indisponible: ${url}`));
    };
    img.src = url;
  });

const defaultCreateCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

/**
 * Télécharge et assemble le fond de carte centré sur `geo`.
 * Ne lève jamais : renvoie null si le fond n'est pas disponible.
 */
export async function fetchMapBackground(
  geo: GeoPoint | null,
  opts: { zoom?: number; widthPx?: number; heightPx?: number } & Deps = {}
): Promise<MapBackground | null> {
  if (!geo) return null;
  const zoom = opts.zoom ?? 19;
  const widthPx = opts.widthPx ?? 1063; // ≈ 180 mm à 150 dpi
  const heightPx = opts.heightPx ?? 815; // ≈ 138 mm à 150 dpi
  const cacheKey = `${geo.lat.toFixed(5)}_${geo.lon.toFixed(5)}_${zoom}_${widthPx}x${heightPx}`;
  if (mapCache.has(cacheKey)) return mapCache.get(cacheKey)!;
  try {
    const loadTile = opts.loadTile ?? defaultLoadTile;
    const createCanvas = opts.createCanvas ?? defaultCreateCanvas;

    const c = toWorldPx(geo.lat, geo.lon, zoom);
    const x0 = c.x - widthPx / 2;
    const y0 = c.y - heightPx / 2;
    const n = 2 ** zoom;
    const tx0 = Math.floor(x0 / TILE);
    const tx1 = Math.floor((x0 + widthPx) / TILE);
    const ty0 = Math.floor(y0 / TILE);
    const ty1 = Math.floor((y0 + heightPx) / TILE);

    const jobs: Promise<{ img: any; dx: number; dy: number }>[] = [];
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (ty < 0 || ty >= n) continue;
        const wx = ((tx % n) + n) % n;
        const url = OSM_TILE_URL.replace("{z}", String(zoom))
          .replace("{x}", String(wx))
          .replace("{y}", String(ty));
        jobs.push(
          loadTile(url).then((img) => ({ img, dx: tx * TILE - x0, dy: ty * TILE - y0 }))
        );
      }
    }
    const tiles = await Promise.all(jobs); // une tuile manquante = échec complet

    const canvas = createCanvas(widthPx, heightPx);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f2efe9";
    ctx.fillRect(0, 0, widthPx, heightPx);
    tiles.forEach(({ img, dx, dy }) => ctx.drawImage(img, Math.round(dx), Math.round(dy)));

    const dataUrl: string = canvas.toDataURL("image/jpeg", 0.85);
    const result = { dataUrl, mPerPx: metersPerPixel(geo.lat, zoom), widthPx, heightPx, zoom };
    mapCache.set(cacheKey, result);
    return result;
  } catch (e) {
    console.warn("[croquis] fond de carte OSM indisponible, croquis schématique utilisé:", e);
    mapCache.set(cacheKey, null);
    return null;
  }
}
