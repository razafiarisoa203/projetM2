import axiosConfig from "./axios.config";

export interface TopoPoint {
  lat: number;
  lng: number;
}

export interface TopoData {
  id_topo: number;
  titre: string;
  num_parcelle: string;
  superficie: number;
  latitude: number | null;
  longitude: number | null;
  geometry: TopoPoint[] | null;
}

type RawTopo = Record<string, unknown>;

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

const extractGeometry = (raw: RawTopo): TopoPoint[] | null => {
  const candidate = raw.geometry ?? raw.geom ?? raw.polygon ?? raw.coordinates;
  const points: TopoPoint[] = [];
  collectPoints(candidate, points);

  if (points.length < 3) return null;
  const first = points[0];
  const last = points[points.length - 1];
  if (first.lat === last.lat && first.lng === last.lng) points.pop();
  return points.length >= 3 ? points : null;
};

export const topoService = {
  async getTopoById(idTopo: number): Promise<TopoData> {
    try {
      const response = await axiosConfig.get(`/servicetopographie/topos/${idTopo}`);
      const raw = (response.data ?? {}) as RawTopo;
      const superficie = toNumber(raw.superficie);

      return {
        id_topo: toNumber(raw.id_topo) ?? idTopo,
        titre: String(raw.titre ?? ""),
        num_parcelle: String(raw.num_parcelle ?? ""),
        superficie: superficie ?? 0,
        latitude: toNumber(raw.latitude),
        longitude: toNumber(raw.longitude),
        geometry: extractGeometry(raw),
      };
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
