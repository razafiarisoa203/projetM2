import axiosConfig from "./axios.config";

export interface TopoData {
  id?: string | number;
  name?: string;
  nom?: string;
  longitude?: number | string;
  longitude_x?: number | string;
  lon?: number | string;
  lng?: number | string;
  latitude?: number | string;
  latitude_y?: number | string;
  lat?: number | string;
  superficie?: number | string;
  surface?: number | string;
  area?: number | string;
  superficieTerrain?: number | string;
  [key: string]: unknown;
}

export const topographieService = {
  async getTopos(): Promise<TopoData[]> {
    try {
      const response = await axiosConfig.get("/servicetopographie/topos");
      const payload = response.data;

      if (Array.isArray(payload)) return payload;
      if (Array.isArray(payload?.data)) return payload.data;
      if (Array.isArray(payload?.topos)) return payload.topos;

      return [];
    } catch (error) {
      console.error("Erreur chargement des topos:", error);
      return [];
    }
  },
};
