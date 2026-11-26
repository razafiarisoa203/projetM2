import axiosConfig from "./axios.config";

export interface CommuneOption {
  id: string;
  name: string;
}

interface CommuneResponse {
  commune_id?: number | string;
  formatted_id?: string;
  name?: string;
  nom?: string;
  [key: string]: unknown;
}

const communesCache = new Map<string, CommuneOption[]>();

const normalizeCommune = (commune: CommuneResponse): CommuneOption => ({
  id: commune.formatted_id ?? String(commune.commune_id ?? ""),
  name: commune.name ?? commune.nom ?? "",
});

export const communeService = {
  async getCommunesByDistrict(districtId: string): Promise<CommuneOption[]> {
    if (!districtId) return [];

    const cached = communesCache.get(districtId);
    if (cached) return cached;

    try {
      const response = await axiosConfig.get(
        `/serviceterritoire-v2/communes/district/${encodeURIComponent(districtId)}`
      );
      const data = response.data?.data ?? response.data;
      const communes = Array.isArray(data) ? (data as CommuneResponse[]) : [];
      const options = communes
        .map(normalizeCommune)
        .filter((commune) => commune.id !== "" && commune.name !== "");

      communesCache.set(districtId, options);
      return options;
    } catch (error) {
      console.error("[communeService] Erreur lors de la récupération des communes:", error);
      throw new Error("Impossible de charger les communes.");
    }
  },
};
