import axiosConfig from "./axios.config";

export interface CreateTerrainPayload {
  id_terrain: string;
  region_id: string;
  district_id: string;
  commune_id: string;
  fokontany_id: string;
  id_topo: number;
  id_domaine: string;
  status_terrain: string;
  designation_terrain?: string;
  localisation_adresse?: string;
  type_terrain?: "Urbain" | "Rural";
  nature_terrain?: "Terrain nu" | "Bâti";
  statut_foncier?: "Titré" | "cadastré" | "certifié" | "non titré";
  usage_actuel?: string;
}

export type NewTerrainPayload = Omit<CreateTerrainPayload, "id_terrain">;

export type UpdateTerrainPayload = Partial<NewTerrainPayload>;

export interface TerrainRecord {
  id_terrain: string;
  region_id: string;
  district_id: string;
  commune_id: string;
  fokontany_id: string;
  id_topo: number;
  id_domaine: string;
  status_terrain: string;
  designation_terrain: string | null;
  localisation_adresse: string | null;
  type_terrain: string | null;
  nature_terrain: string | null;
  statut_foncier: string | null;
  usage_actuel: string | null;
  region: string;
  district: string;
  commune: string;
  fokontany: string;
}

const normalizeTerrain = (terrain: Record<string, unknown>): TerrainRecord => {
  const fokontany = terrain.fokontany_id;
  return {
    id_terrain: String(terrain.id_terrain ?? ""),
    region_id: String(terrain.region_id ?? ""),
    district_id: String(terrain.district_id ?? ""),
    commune_id: String(terrain.commune_id ?? ""),
    fokontany_id:
      typeof fokontany === "object" && fokontany !== null
        ? String(
            (fokontany as Record<string, unknown>).formatted_id ??
              (fokontany as Record<string, unknown>).fokotany_id ??
              ""
          )
        : String(fokontany ?? ""),
    id_topo: Number(terrain.id_topo ?? 0),
    id_domaine: String(terrain.id_domaine ?? ""),
    status_terrain: String(terrain.status_terrain ?? ""),
    designation_terrain:
      terrain.designation_terrain == null ? null : String(terrain.designation_terrain),
    localisation_adresse:
      terrain.localisation_adresse == null ? null : String(terrain.localisation_adresse),
    type_terrain: terrain.type_terrain == null ? null : String(terrain.type_terrain),
    nature_terrain: terrain.nature_terrain == null ? null : String(terrain.nature_terrain),
    statut_foncier: terrain.statut_foncier == null ? null : String(terrain.statut_foncier),
    usage_actuel: terrain.usage_actuel == null ? null : String(terrain.usage_actuel),
    region: String(terrain.region ?? ""),
    district: String(terrain.district ?? ""),
    commune: String(terrain.commune ?? ""),
    fokontany: String(terrain.fokontany ?? ""),
  };
};

export const terrainService = {
  async getTerrains(): Promise<TerrainRecord[]> {
    try {
      const limit = 100;
      const terrains: TerrainRecord[] = [];
      let page = 1;
      let hasMorePages = true;

      while (hasMorePages) {
        const response = await axiosConfig.get("/serviceterrain/terrains", {
          params: {
            sortBy: "id_terrain",
            sortOrder: "DESC",
            limit,
            page,
          },
        });
        const body = response.data;
        const result = body?.data ?? body;
        const rows = result?.data ?? result;
        const pageTerrains = Array.isArray(rows)
          ? (rows as Record<string, unknown>[])
          : [];
        terrains.push(...pageTerrains.map(normalizeTerrain));

        const pagination =
          result?.meta?.pagination ??
          result?.pagination ??
          body?.meta?.pagination ??
          body?.pagination;
        const reportedPages =
          pagination?.total_pages ??
          pagination?.totalPages ??
          result?.totalPages ??
          body?.totalPages ??
          result?.links?.totalpage ??
          body?.links?.totalpage;
        const totalPages =
          reportedPages == null ? null : Number(reportedPages);
        hasMorePages =
          totalPages !== null && Number.isFinite(totalPages)
            ? page < totalPages
            : pageTerrains.length === limit;
        page += 1;
      }

      return terrains;
    } catch (error) {
      console.error("[terrainService] Erreur lors de la récupération des terrains:", error);
      throw new Error("Impossible de charger les terrains.");
    }
  },

  async getTerrainById(id_terrain: string): Promise<TerrainRecord | null> {
    try {
      const response = await axiosConfig.get(`/serviceterrain/terrains/${id_terrain}`);
      const data = response.data?.data ?? response.data;
      if (data && typeof data === "object" && !Array.isArray(data)) {
        return normalizeTerrain(data as Record<string, unknown>);
      }
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status !== 404) {
        console.error("[terrainService] Erreur lors de la récupération du terrain:", error);
      }
    }

    const terrains = await this.getTerrains();
    return terrains.find((terrain) => terrain.id_terrain === id_terrain) ?? null;
  },

  async getNextTerrainId(): Promise<string> {
    const terrains = await this.getTerrains();
    const maxId = terrains.reduce((max, terrain) => {
      const match = /^(\d+)/.exec(terrain.id_terrain);
      const id_terrain = match ? Number(match[1]) : 0;
      return Number.isFinite(id_terrain) && id_terrain > max ? id_terrain : max;
    }, 0);
    return String(maxId + 1);
  },

  async createTerrain(payload: NewTerrainPayload) {
    try {
      const response = await axiosConfig.post("/serviceterrain/terrains", payload);
      return response.data;
    } catch (error) {
      console.error("[terrainService] Erreur lors de la création du terrain:", error);
      throw error;
    }
  },

  async updateTerrain(id_terrain: string, payload: UpdateTerrainPayload) {
    try {
      const response = await axiosConfig.patch(`/serviceterrain/terrains/${id_terrain}`, payload);
      return response.data;
    } catch (error) {
      console.error("[terrainService] Erreur lors de la modification du terrain:", error);
      throw error;
    }
  },

  async deleteTerrain(id_terrain: string) {
    try {
      await axiosConfig.delete(`/serviceterrain/terrains/${id_terrain}`);
    } catch (error) {
      console.error("[terrainService] Erreur lors de la suppression du terrain:", error);
      throw error;
    }
  },
};
