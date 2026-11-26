import axiosConfig from "./axios.config";

export interface Region {
  region_id?: number | string;
  formatted_id?: string;
  name?: string;
  [key: string]: unknown;
}

export interface AdministrativeOption {
  id: string;
  name: string;
  raw?: Record<string, unknown>;
  [key: string]: unknown;
}

const normalizeRegion = (region: Region) => ({
  ...region,
  id: region.formatted_id ?? String(region.region_id ?? ""),
  region_id: region.formatted_id ?? String(region.region_id ?? ""),
  name: region.name ?? "",
});

export const regionService = {
  async getRegions(): Promise<ReturnType<typeof normalizeRegion>[]> {
    try {
      const response = await axiosConfig.get("/serviceterritoire-v2/regions", {
        params: { page: 1, limit: 100 },
      });
      const data = response.data?.data ?? response.data?.regions ?? response.data;
      const regions = Array.isArray(data) ? data : [];
      return regions.map((region: Region) => normalizeRegion(region));
    } catch (error) {
      console.error("[regionService] Erreur lors de la récupération des régions:", error);
      throw new Error("Impossible de charger les régions.");
    }
  },
};
