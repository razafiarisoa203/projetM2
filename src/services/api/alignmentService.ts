// src/services/api/alignmentService.js
import axiosConfig from "./axios.config";
import { authService } from "./authService";

/**
 * Retourne l'ID du citoyen connecté (même logique que HeaderDashboard).
 * Retourne null si l'utilisateur n'est pas identifié.
 */
// Profil enregistré par l'application (contient id_citizen), lisible même si le token a expiré
const readStoredProfile = () => {
  try {
    return JSON.parse(sessionStorage.getItem("user_profile") || "{}");
  } catch {
    return {};
  }
};

const getCurrentCitizenId = async () => {
  const user = authService.getUserInfo() || {};
  const legacyUserId = user.id;
  const storedProfile = readStoredProfile();

  let id =
    user.id_citizen ||
    user.citizen_id ||
    user.citizen?.id_citizen ||
    storedProfile.id_citizen ||
    storedProfile.citizen?.id_citizen ||
    null;

  // Repli : on demande le profil au serveur (/serviceauth/auth/profile)
  if (!id) {
    const profile = await authService.getUserProfile();
    id =
      profile?.id_citizen ||
      profile?.citizen_id ||
      profile?.citizen?.id_citizen ||
      profile?.data?.id_citizen ||
      null;
  }

  if (!id) id = legacyUserId || null;
  return id ? String(id).trim() : null;
};

export const alignmentService = {
  // Récupération de tous les alignements du mandataire connecté
  getAllAlignment: async (mandataire = null) => {
    // Si aucun ID n'est fourni, on utilise celui du citoyen connecté
    const idMandataire = mandataire || (await getCurrentCitizenId());
    if (!idMandataire) {
      throw new Error("Impossible d'identifier le mandataire connecté.");
    }

    try {
      const limit = 100;
      const alignments = [];
      let page = 1;
      let hasMorePages = true;

      while (hasMorePages) {
        const response = await axiosConfig.get("/servicealignement/alignment", {
          params: {
            mandataire: idMandataire,
            limit,
            page,
          },
        });
        const body = response.data;
        const result = body?.data ?? body;
        const payload = result?.data ?? result;
        const pageAlignments = Array.isArray(payload)
          ? payload
          : Array.isArray(result?.items)
            ? result.items
            : Array.isArray(payload?.items)
              ? payload.items
              : [];
        alignments.push(...pageAlignments);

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
          body?.links?.totalpage ??
          (pagination?.total_items != null && pagination?.items_per_page
            ? Math.ceil(pagination.total_items / pagination.items_per_page)
            : null);
        const totalPages =
          reportedPages == null ? null : Number(reportedPages);
        hasMorePages =
          totalPages !== null && Number.isFinite(totalPages)
            ? page < totalPages
            : pageAlignments.length === limit;
        page += 1;
      }

      return alignments;
    } catch (error) {
      if (error.response?.status === 404) {
        return [];
      }
      console.error("Erreur lors de la récupération des alignements:", error);
      throw error;
    }
  },

  getConstructionByReference: async (referenceAlignement) => {
    const ref = String(referenceAlignement || "").trim();
    if (!ref) return null;

    try {
      const response = await axiosConfig.get(
        `/servicealignement/alignment/by-reference/${encodeURIComponent(ref)}`
      );
      // Support JSend et formes plates : { data: {...} } | { data: { data: {...} } } | {...}
      const body = response.data;
      const payload = body?.data ?? body;
      const alignment =
        payload && typeof payload === "object" && !Array.isArray(payload)
          ? payload?.data && typeof payload.data === "object" && !Array.isArray(payload.data)
            ? payload.data
            : payload
          : null;

      if (!alignment || typeof alignment !== "object") return null;

      // Normaliser le champ référence (backends hétérogènes)
      if (!alignment.referenceAlignement) {
        alignment.referenceAlignement =
          alignment.reference ||
          alignment.ref_alignement ||
          alignment.refAlignement ||
          ref;
      }
      return alignment;
    } catch (error) {
      if (error.response?.status === 404) {
        return null;
      }
      console.error("❌ Erreur lors de la récupération de l'alignement par référence :", error);
      throw error;
    }
  },

  // Création d'un alignement : id_mandataire = id_citizen de l'utilisateur connecté
  createAlignment: async (donneAlignment) => {
    const idMandataire = await getCurrentCitizenId();

    if (!idMandataire) {
      throw new Error("Utilisateur non identifié, veuillez vous reconnecter.");
    }

    // On écrase toute valeur vide ou " " envoyée par le formulaire
    let payload;
    if (donneAlignment instanceof FormData) {
      donneAlignment.set("id_mandataire", idMandataire);
      payload = donneAlignment;
    } else {
      payload = { ...donneAlignment, id_mandataire: idMandataire };
    }

    // Log de contrôle (à retirer une fois le problème réglé)
    if (payload instanceof FormData) {
      console.log("[alignmentService] id_mandataire envoyé :", payload.get("id_mandataire"));
    } else {
      console.log("[alignmentService] id_mandataire envoyé :", payload.id_mandataire);
    }

    try {
      const response = await axiosConfig.post("/servicealignement/alignment", payload);
      return response.data;
    } catch (error) {
      console.error(
        "Erreur lors de la création de l'alignement:",
        error?.response?.data || error
      );
      throw error;
    }
  },

  // Récupérer un terrain par ID
  getTerrainById: async (id_terrain) => {
    try {
      const response = await axiosConfig.get(`/servicealignement/terrain/${id_terrain}`);
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la récupération de terrain:", error);
      throw error;
    }
  },

  // Récupérer un terrain par numéro de titre
  getTerrainByTitre: async (num_titre) => {
    try {
      const response = await axiosConfig.get(
        `/servicealignement/terrain/by-num-titre/${num_titre}`
      );
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la récupération de terrain:", error);
      throw error;
    }
  },

  // Récupérer un alignement par ID
  getAlignmentById: async (id) => {
    try {
      const response = await axiosConfig.get(`/servicealignement/alignment/${id}`);
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la récupération de l'alignement:", error);
      throw error;
    }
  },

  // Récupérer un alignement par ID avec tous les détails
  getAlignmentDetails: async (id) => {
    try {
      const response = await axiosConfig.get(`/servicealignement/alignment/${id}/details`);
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la récupération des détails:", error);
      throw error;
    }
  },

  // Générer un PDF pour un alignement
  generateAlignmentPDF: async (id) => {
    try {
      const response = await axiosConfig.get(`/servicealignement/alignment/${id}/pdf`, {
        responseType: "blob",
      });
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la génération du PDF:", error);
      throw error;
    }
  },

  // Mettre à jour le statut d'un alignement
  updateAlignmentStatus: async (id, status) => {
    try {
      const response = await axiosConfig.patch(`/servicealignement/alignment/${id}/status`, {
        status,
      });
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la mise à jour du statut:", error);
      throw error;
    }
  },

  // Création d'un terrain
  createTerrain: async (terrainData) => {
    try {
      const response = await axiosConfig.post("/servicealignement/terrain", terrainData);
      return response.data;
    } catch (error) {
      console.error("Erreur lors de la création du terrain:", error);
      throw error;
    }
  },

  /**
   * Charge le dossier complet comme côté commune :
   * 1) alignment
   * 2) serviceterrain/terrains/:id
   * 3) servicetopographie/topos/:id
   * Retourne un objet prêt pour buildPvData / generateBothAttachments.
   */
  /**
   * Alignement par référence (même endpoint que la commune).
   * Alias clair de getConstructionByReference.
   */
  getAlignmentByReference: async (referenceAlignement) => {
    return alignmentService.getConstructionByReference(referenceAlignement);
  },

  /**
   * Contexte complet pour documents (arrêté / PV) :
   * référence → alignement → terrain → topographie.
   */
  getFullContextByReference: async (referenceAlignement) => {
    const base = await alignmentService.getConstructionByReference(referenceAlignement);
    if (!base) return null;
    const id = base?.id_align ?? base?.id;
    if (id != null && /^\d+$/.test(String(id))) {
      try {
        return await alignmentService.getFullDossierForDocuments(id);
      } catch (e) {
        console.warn("[getFullContextByReference] enrichissement KO:", e?.message || e);
        return { ...base, _raw: base };
      }
    }
    return { ...base, _raw: base };
  },

    getFullDossierForDocuments: async (id) => {
    const unwrap = (value) => {
      if (value == null) return value;
      if (Array.isArray(value)) return value;
      if (typeof value !== "object") return value;
      // { data: { ... } } ou { data: { data: {...} } }
      if (value.data != null && typeof value.data === "object" && !Array.isArray(value.data)) {
        const inner = value.data;
        if (inner.data != null && typeof inner.data === "object" && !Array.isArray(inner.data) && (inner.status || inner.message)) {
          return unwrap(inner);
        }
        // Prefer object that looks like an entity (has id fields)
        return inner;
      }
      return value;
    };

    // 1) Alignement
    const alignRes = await axiosConfig.get(`/servicealignement/alignment/${id}`);
    const alignment = unwrap(alignRes?.data) || {};

    // 2) Terrain (même endpoint que la commune)
    let terrain = {};
    const terrainId = alignment.id_terrain || alignment.idTerrain || alignment.terrain?.id_terrain;
    if (terrainId) {
      try {
        const terrainRes = await axiosConfig.get(
          `/serviceterrain/terrains/${encodeURIComponent(String(terrainId))}`
        );
        terrain = unwrap(terrainRes?.data) || {};
      } catch (e) {
        console.warn("[getFullDossierForDocuments] serviceterrain indisponible, repli servicealignement/terrain:", e?.message || e);
        try {
          const fallback = await axiosConfig.get(`/servicealignement/terrain/${encodeURIComponent(String(terrainId))}`);
          terrain = unwrap(fallback?.data) || {};
        } catch (e2) {
          console.warn("[getFullDossierForDocuments] terrain fallback échoué:", e2?.message || e2);
        }
      }
    }

    // 3) Topographie
    let topo = {};
    const topoId =
      terrain.id_topo ||
      terrain.idTopo ||
      alignment.id_topo ||
      alignment.idTopo ||
      alignment.topographie?.id_topo;
    if (topoId) {
      try {
        const topoRes = await axiosConfig.get(
          `/servicetopographie/topos/${encodeURIComponent(String(topoId))}`
        );
        topo = unwrap(topoRes?.data) || {};
      } catch (e) {
        console.warn("[getFullDossierForDocuments] servicetopographie indisponible:", e?.message || e);
      }
    }

    // Dossier unifié (compatible buildPvData côté commune)
    return {
      ...alignment,
      terrain,
      topographie: topo,
      topo,
      localisation: {
        region: terrain.region || alignment.region,
        district: terrain.district || alignment.district,
        commune: terrain.commune || alignment.commune,
        fokontany: terrain.fokontany || terrain.fokotany || alignment.fokotany || alignment.fokontany,
      },
      administratif: {
        reference: alignment.referenceAlignement || alignment.reference,
        montant: alignment.montant,
        serviceTechnique: alignment.service_technique,
        chefServiceTechnique: alignment.chef_service_technique,
        maire: alignment.maire,
      },
      _raw: {
        ...alignment,
        terrain,
        topographie: topo,
        topo,
      },
    };
  },

};
