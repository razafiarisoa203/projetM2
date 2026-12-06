import axiosConfig from "./axios.config";
import { nextSequentialStringId } from "../../utils/stringIds";

export interface TerrainDocumentInput {
  type_document: string;
  object_name: string;
  original_name?: string;
  mime_type?: string;
  size_bytes?: number;
}

export interface TerrainDocumentRecord {
  id_document: number;
  id_terrain: string;
  type_document: string;
  object_name: string;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: string | null;
  created_at: string;
}

export interface CreateTerrainPayload {
  id_terrain: string;
  region_id: string;
  district_id: string;
  commune_id: string;
  fokontany_id: string;
  id_topo: string;
  id_domaine: string;
  status_terrain: string;
  designation_terrain?: string;
  localisation_adresse?: string;
  type_terrain?: "Urbain" | "Rural";
  nature_terrain?: "Terrain nu" | "Bâti";
  statut_foncier?: "Titré" | "cadastré" | "certifié" | "non titré";
  usage_actuel?: string;
  documents?: TerrainDocumentInput[];
}

export type NewTerrainPayload = CreateTerrainPayload;
export type UpdateTerrainPayload = Partial<NewTerrainPayload>;

export interface TerrainRecord {
  id_terrain: string;
  id_user?: string | null;
  region_id: string;
  district_id: string;
  commune_id: string;
  fokontany_id: string;
  id_topo: string;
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
  documents: TerrainDocumentRecord[];
}

interface JsendListBody {
  data?: unknown;
  meta?: { pagination?: { total_pages?: unknown } };
  links?: { nextpage?: unknown; totalpage?: unknown };
}

const normalizeTerrain = (terrain: Record<string, unknown>): TerrainRecord => {
  const fokontany = terrain.fokontany_id;
  return {
    id_terrain: String(terrain.id_terrain ?? ""),
    id_user: terrain.id_user == null ? null : String(terrain.id_user),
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
    id_topo: String(terrain.id_topo ?? ""),
    id_domaine: String(terrain.id_domaine ?? ""),
    status_terrain: String(terrain.status_terrain ?? ""),
    designation_terrain: terrain.designation_terrain == null ? null : String(terrain.designation_terrain),
    localisation_adresse: terrain.localisation_adresse == null ? null : String(terrain.localisation_adresse),
    type_terrain: terrain.type_terrain == null ? null : String(terrain.type_terrain),
    nature_terrain: terrain.nature_terrain == null ? null : String(terrain.nature_terrain),
    statut_foncier: terrain.statut_foncier == null ? null : String(terrain.statut_foncier),
    usage_actuel: terrain.usage_actuel == null ? null : String(terrain.usage_actuel),
    region: String(terrain.region ?? ""),
    district: String(terrain.district ?? ""),
    commune: String(terrain.commune ?? ""),
    fokontany: String(terrain.fokontany ?? ""),
    documents: Array.isArray(terrain.documents)
      ? terrain.documents.map((document: Record<string, unknown>) => ({
          id_document: Number(document.id_document),
          id_terrain: String(document.id_terrain ?? terrain.id_terrain ?? ""),
          type_document: String(document.type_document ?? ""),
          object_name: String(document.object_name ?? ""),
          original_name:
            document.original_name == null ? null : String(document.original_name),
          mime_type: document.mime_type == null ? null : String(document.mime_type),
          size_bytes: document.size_bytes == null ? null : String(document.size_bytes),
          created_at: String(document.created_at ?? ""),
        }))
      : [],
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
        const response = await axiosConfig.get<JsendListBody>("/serviceterrain/terrains", {
          params: { sortBy: "id_terrain", sortOrder: "DESC", limit, page },
        });
        const body = response.data ?? {};
        const rows = Array.isArray(body.data) ? (body.data as Record<string, unknown>[]) : [];
        terrains.push(...rows.map(normalizeTerrain));

        const totalPages = Number(body.meta?.pagination?.total_pages ?? body.links?.totalpage);
        if (Number.isFinite(totalPages)) {
          hasMorePages = page < totalPages;
        } else {
          const nextPage = Number(body.links?.nextpage);
          hasMorePages = Number.isFinite(nextPage) ? page < nextPage : rows.length === limit;
        }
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
      const response = await axiosConfig.get(`/serviceterrain/terrains/${encodeURIComponent(id_terrain)}`);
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
    return null;
  },

  async downloadTerrainDocument(
    id_terrain: string,
    id_document: number
  ): Promise<Blob> {
    try {
      const response = await axiosConfig.get(
        `/serviceterrain/terrains/${encodeURIComponent(id_terrain)}/documents/${id_document}/download`,
        { responseType: "blob" }
      );
      return response.data;
    } catch (error) {
      console.error("[terrainService] Erreur lors du téléchargement de la pièce:", error);
      throw error;
    }
  },

  async previewTerrainDocument(
    id_terrain: string,
    id_document: number
  ): Promise<Blob> {
    try {
      const response = await axiosConfig.get(
        `/serviceterrain/terrains/${encodeURIComponent(id_terrain)}/documents/${id_document}/preview`,
        { responseType: "blob" }
      );
      return response.data;
    } catch (error) {
      console.error("[terrainService] Erreur lors de l'aperçu de la pièce:", error);
      throw error;
    }
  },

  async getNextTerrainId(): Promise<string> {
    const terrains = await this.getTerrains();
    return nextSequentialStringId(terrains.map((terrain) => terrain.id_terrain));
  },

  async createTerrain(payload: NewTerrainPayload) {
    try {
      const response = await axiosConfig.post("/serviceterrain/terrains", payload);
      return response.data?.data ?? response.data;
    } catch (error) {
      console.error("[terrainService] Erreur lors de la création du terrain:", error);
      throw error;
    }
  },

  async updateTerrain(id_terrain: string, payload: UpdateTerrainPayload) {
    try {
      const response = await axiosConfig.patch(
        `/serviceterrain/terrains/${encodeURIComponent(id_terrain)}`,
        payload
      );
      return response.data?.data ?? response.data;
    } catch (error) {
      console.error("[terrainService] Erreur lors de la modification du terrain:", error);
      throw error;
    }
  },

  async deleteTerrain(id_terrain: string) {
    try {
      await axiosConfig.delete(`/serviceterrain/terrains/${encodeURIComponent(id_terrain)}`);
    } catch (error) {
      console.error("[terrainService] Erreur lors de la suppression du terrain:", error);
      throw error;
    }
  },
};
