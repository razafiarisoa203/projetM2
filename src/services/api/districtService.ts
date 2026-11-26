import axiosConfig from "./axios.config";

export interface District {
  district_id?: number | string;
  formatted_id?: string;
  name?: string;
  region?: { formatted_id?: string; region_id?: number | string };
  [key: string]: unknown;
}

const normalizeDistrict = (district: District) => ({
  ...district,
  id: district.formatted_id ?? String(district.district_id ?? ""),
  district_id: district.formatted_id ?? String(district.district_id ?? ""),
  name: district.name ?? "",
  region_formatted_id:
    district.region?.formatted_id ?? String(district.region?.region_id ?? ""),
});

export const districtService = {
  async getDistrictsByRegion(regionId: string): Promise<ReturnType<typeof normalizeDistrict>[]> {
    if (!regionId) return [];

    try {
      let allDistricts: District[] = [];
      let currentPage = 1;
      let hasMorePages = true;

      while (hasMorePages) {
        const response = await axiosConfig.get("/serviceterritoire-v2/districts", {
          params: { page: currentPage, limit: 100 },
        });
        const data = response.data?.data ?? response.data;
        const districts = Array.isArray(data) ? (data as District[]) : [];
        allDistricts = [...allDistricts, ...districts];
        hasMorePages = districts.length === 100;
        currentPage += 1;
      }

      return allDistricts
        .map((district) => normalizeDistrict(district))
        .filter((district) => district.region_formatted_id === regionId);
    } catch (error) {
      console.error("[districtService] Erreur lors de la récupération des districts:", error);
      throw new Error("Impossible de charger les districts.");
    }
  },
};
