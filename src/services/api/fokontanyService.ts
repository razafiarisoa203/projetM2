import axiosConfig from "./axios.config";

export interface Fokontany {
  fokotany_id?: number | string;
  formatted_id?: string;
  name?: string;
  [key: string]: unknown;
}

const normalizeFokontany = (fokontany: Fokontany) => ({
  ...fokontany,
  id: fokontany.formatted_id ?? String(fokontany.fokotany_id ?? ""),
  fokontany_id: fokontany.formatted_id ?? String(fokontany.fokotany_id ?? ""),
  name: fokontany.name ?? "",
});

export const fokontanyService = {
  async getFokontanyByCommune(communeId: string): Promise<ReturnType<typeof normalizeFokontany>[]> {
    if (!communeId) return [];

    try {
      let allFokontany: Fokontany[] = [];
      let currentPage = 1;
      let hasMorePages = true;

      while (hasMorePages) {
        const response = await axiosConfig.get(
          `/serviceterritoire-v2/fokotanys/commune/${communeId}`,
          { params: { page: currentPage, limit: 100 } }
        );
        const data = response.data?.data ?? response.data;
        const fokontany = Array.isArray(data) ? (data as Fokontany[]) : [];
        allFokontany = [...allFokontany, ...fokontany];
        hasMorePages = fokontany.length === 100;
        currentPage += 1;
      }

      return allFokontany.map((item) => normalizeFokontany(item));
    } catch (error) {
      console.error("[fokontanyService] Erreur lors de la récupération des fokontany:", error);
      throw new Error("Impossible de charger les fokontany.");
    }
  },
};
