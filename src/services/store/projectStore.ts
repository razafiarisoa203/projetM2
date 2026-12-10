import type { FicheTechnique, Infrastructure, Projet } from "../../role/gestionnaireprojet/types";

export const PROJECT_STORAGE_KEY = "gestionnaire-projet:data";

export type ProjectStore = {
  infrastructures: Infrastructure[];
  fiches: FicheTechnique[];
  projets: Projet[];
};

export const emptyProjectStore = (): ProjectStore => ({
  infrastructures: [],
  fiches: [],
  projets: [],
});

const normalizeFiche = (fiche: any): FicheTechnique => ({
  ...fiche,
  statut: fiche?.statut ?? "brouillon",
  priorite: fiche?.priorite ?? "moyenne",
  historique: Array.isArray(fiche?.historique) ? fiche.historique : [],
});

export const loadProjectStore = (): ProjectStore => {
  try {
    const raw = localStorage.getItem(PROJECT_STORAGE_KEY);
    if (!raw) return emptyProjectStore();
    const parsed = JSON.parse(raw) ?? {};
    return {
      infrastructures: Array.isArray(parsed.infrastructures) ? parsed.infrastructures : [],
      fiches: Array.isArray(parsed.fiches) ? parsed.fiches.map(normalizeFiche) : [],
      projets: Array.isArray(parsed.projets) ? parsed.projets : [],
    };
  } catch {
    return emptyProjectStore();
  }
};

export const saveProjectStore = (store: ProjectStore) => {
  try {
    localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
};
