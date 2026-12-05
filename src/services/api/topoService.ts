import axiosConfig from "./axios.config";

export interface TopoPoint {
  lat: number;
  lng: number;
}

export interface GeoJsonPolygon {
  type: "Polygon";
  coordinates: number[][][]; // [longitude, latitude]
}

export interface TopoData {
  [key: string]: unknown;
  id_topo: string;
  titre: string;
  num_titre: string;
  num_parcelle: string;
  indice: string | null;
  superficie: number;
  section_dite: string | null;
  caton: string | null;
  latitude: number | null;
  longitude: number | null;
  polygone: GeoJsonPolygon | null;
  geometry: TopoPoint[] | null;
  geometryApprox: boolean;
}

export interface CreateTopoPayload {
  id_topo: string;
  num_titre: string;
  num_parcelle: string;
  indice?: string;
  superficie: number;
  polygone: GeoJsonPolygon;
  section_dite?: string;
  caton?: string;
  longitude?: number;
  latitude?: number;
}

type RawTopo = Record<string, unknown>;
type TopoListParams = {
  search?: string;
  sortBy?: "id_topo" | "num_titre" | "num_parcelle" | "superficie" | "section_dite" | "caton";
  sortOrder?: "ASC" | "DESC";
};
type TopoListResponse = {
  data?: unknown;
  meta?: { pagination?: { total_pages?: unknown } };
  links?: { totalpage?: unknown };
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

const pointFrom = (value: unknown): TopoPoint | null => {
  if (Array.isArray(value) && value.length >= 2) {
    const lng = toNumber(value[0]);
    const lat = toNumber(value[1]);
    if (lng !== null && lat !== null) return { lat, lng };
  }
  if (typeof value === "object" && value !== null) {
    const obj = value as RawTopo;
    const lat = toNumber(obj.lat);
    const lng = toNumber(obj.lng ?? obj.lon ?? obj.longitude);
    if (lat !== null && lng !== null) return { lat, lng };
  }
  return null;
};

const collectPoints = (node: unknown, points: TopoPoint[]): void => {
  const point = pointFrom(node);
  if (point) {
    points.push(point);
    return;
  }
  if (Array.isArray(node)) {
    node.forEach((item) => collectPoints(item, points));
    return;
  }
  if (typeof node === "object" && node !== null) {
    const obj = node as RawTopo;
    if (Array.isArray(obj.coordinates)) collectPoints(obj.coordinates, points);
    if (Array.isArray(obj.rings)) collectPoints(obj.rings, points);
  }
};

const squareAroundPoint = (
  lat: number,
  lng: number,
  superficie: number
): TopoPoint[] => {
  const side = Math.sqrt(superficie);
  const metersPerDegree = 111320;
  const cosLat = Math.max(Math.cos((lat * Math.PI) / 180), 0.01);
  const halfLat = side / 2 / metersPerDegree;
  const halfLng = side / 2 / (metersPerDegree * cosLat);
  return [
    { lat: lat + halfLat, lng: lng - halfLng },
    { lat: lat + halfLat, lng: lng + halfLng },
    { lat: lat - halfLat, lng: lng + halfLng },
    { lat: lat - halfLat, lng: lng - halfLng },
  ];
};

const resolveGeometry = (
  raw: RawTopo
): { points: TopoPoint[] | null; approx: boolean } => {
  const candidate = raw.polygone ?? raw.geometry ?? raw.geom ?? raw.polygon ?? raw.coordinates;
  const points: TopoPoint[] = [];
  collectPoints(candidate, points);

  if (points.length >= 3) {
    const first = points[0];
    const last = points[points.length - 1];
    if (first.lat === last.lat && first.lng === last.lng) points.pop();
    return { points: points.length >= 3 ? points : null, approx: false };
  }

  const lat = toNumber(raw.latitude);
  const lng = toNumber(raw.longitude);
  const superficie = toNumber(raw.superficie);
  if (
    lat !== null &&
    lng !== null &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    superficie !== null &&
    superficie > 0
  ) {
    return { points: squareAroundPoint(lat, lng, superficie), approx: true };
  }

  return { points: null, approx: false };
};

const normalizeTopo = (raw: RawTopo, fallbackId?: string): TopoData => {
  const geometry = resolveGeometry(raw);
  return {
    ...raw,
    id_topo: String(raw.id_topo ?? fallbackId ?? ""),
    titre: String(raw.titre ?? raw.num_titre ?? ""),
    num_titre: String(raw.num_titre ?? raw.titre ?? ""),
    num_parcelle: String(raw.num_parcelle ?? ""),
    indice: raw.indice == null ? null : String(raw.indice),
    superficie: toNumber(raw.superficie) ?? 0,
    section_dite: raw.section_dite == null ? null : String(raw.section_dite),
    caton: raw.caton == null ? null : String(raw.caton),
    latitude: toNumber(raw.latitude),
    longitude: toNumber(raw.longitude),
    polygone:
      raw.polygone && typeof raw.polygone === "object"
        ? (raw.polygone as GeoJsonPolygon)
        : null,
    geometry: geometry.points,
    geometryApprox: geometry.approx,
  };
};

/** Convertit les points dessinés (lat/lng) en GeoJSON WGS84 [longitude, latitude]. */
export const toGeoJsonPolygon = (points: TopoPoint[]): GeoJsonPolygon => {
  const ring = points.map((point) => [point.lng, point.lat]);
  if (ring.length > 0) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return { type: "Polygon", coordinates: [ring] };
};

export const topoService = {
  async getTopos(params: TopoListParams = {}): Promise<TopoData[]> {
    try {
      const limit = 100;
      const allTopos: TopoData[] = [];
      let page = 1;
      let totalPages: number | null = null;
      let hasMorePages = true;

      while (hasMorePages) {
        const response = await axiosConfig.get<TopoListResponse>("/servicetopographie/topos", {
          params: {
            ...(params.search?.trim() ? { search: params.search.trim() } : {}),
            sortBy: params.sortBy ?? "id_topo",
            sortOrder: params.sortOrder ?? "ASC",
            limit,
            page,
          },
        });
        const body = response.data;
        const rows = Array.isArray(body?.data)
          ? (body.data as RawTopo[])
          : Array.isArray(body)
            ? (body as RawTopo[])
            : [];
        allTopos.push(...rows.map((raw) => normalizeTopo(raw)));

        const reportedPages = toNumber(
          body?.meta?.pagination?.total_pages ?? body?.links?.totalpage
        );
        if (reportedPages !== null) {
          totalPages = reportedPages;
          hasMorePages = page < totalPages;
        } else {
          hasMorePages = rows.length === limit;
        }
        page += 1;
      }

      return allTopos;
    } catch (error) {
      console.error("[topoService] Erreur lors de la récupération des topos:", error);
      throw new Error("Impossible de charger les topos.");
    }
  },

  async getNextTopoId(): Promise<string> {
    const topos = await this.getTopos({ sortBy: "id_topo", sortOrder: "DESC" });
    const maxId = topos.reduce((max, topo) => {
      const match = /^(\d+)/.exec(String(topo.id_topo ?? ""));
      const value = match ? Number(match[1]) : 0;
      return Number.isFinite(value) && value > max ? value : max;
    }, 0);
    return String(maxId + 1);
  },

  async createTopo(payload: CreateTopoPayload): Promise<TopoData> {
    const response = await axiosConfig.post("/servicetopographie/topos", payload);
    const data = response.data?.data ?? response.data;
    return normalizeTopo((data ?? payload) as RawTopo, payload.id_topo);
  },

  async getTopoById(idTopo: string | number): Promise<TopoData> {
    try {
      const response = await axiosConfig.get(
        `/servicetopographie/topos/${encodeURIComponent(String(idTopo))}`
      );
      const payload = response.data?.data ?? response.data;
      if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
        throw new Error("Réponse invalide du service topographie.");
      }
      const raw = payload as RawTopo;
      return normalizeTopo(raw, String(idTopo));
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        throw new Error(`Topo introuvable (id_topo = ${idTopo}).`);
      }
      console.error("[topoService] Erreur lors de la récupération du topo:", error);
      throw new Error(`Impossible de charger le topo n°${idTopo}.`);
    }
  },
};
