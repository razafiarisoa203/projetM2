export type DomainId = "routes" | "infrastructures" | "environnement" | "assainissement" | "marches";

export type Domain = {
  id: DomainId;
  label: string;
  technicien: string;
  accent: string;
  dot: string;
};

export const DOMAINS: Domain[] = [
  { id: "routes", label: "Routes", technicien: "Techniciens routes", accent: "bg-sky-50 text-sky-700 ring-sky-100", dot: "bg-sky-500" },
  { id: "infrastructures", label: "Infrastructures", technicien: "Techniciens infrastructures", accent: "bg-violet-50 text-violet-700 ring-violet-100", dot: "bg-violet-500" },
  { id: "environnement", label: "Environnement", technicien: "Techniciens environnement", accent: "bg-emerald-50 text-emerald-700 ring-emerald-100", dot: "bg-emerald-500" },
  { id: "assainissement", label: "Assainissement", technicien: "Techniciens assainissement", accent: "bg-cyan-50 text-cyan-700 ring-cyan-100", dot: "bg-cyan-500" },
  { id: "marches", label: "Marchés", technicien: "Techniciens marchés", accent: "bg-amber-50 text-amber-700 ring-amber-100", dot: "bg-amber-500" },
];

export const getDomain = (id: DomainId): Domain => DOMAINS.find((d) => d.id === id) ?? DOMAINS[0];

/* ------------------------------- Infrastructures ------------------------------- */

export type InfraEtat = "bon" | "moyen" | "degrade" | "hors_service";

export type Infrastructure = {
  id: string;
  code: string;
  name: string;
  domain: DomainId;
  type: string;
  location: string;
  etat: InfraEtat;
  miseEnService: string;
  description: string;
  lat?: number;
  lng?: number;
};

export type InfrastructureDraft = Omit<Infrastructure, "id">;

export const INFRA_TYPES = ["Voirie", "Pont", "Réseau d'eau", "Drainage", "Marché", "Éclairage public", "Bâtiment", "Autre"];

export const ETAT_LABELS: Record<InfraEtat, string> = {
  bon: "Bon état",
  moyen: "État moyen",
  degrade: "Dégradé",
  hors_service: "Hors service",
};

export const etatClasses: Record<InfraEtat, string> = {
  bon: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  moyen: "bg-amber-50 text-amber-700 ring-amber-100",
  degrade: "bg-orange-50 text-orange-700 ring-orange-100",
  hors_service: "bg-red-50 text-red-700 ring-red-100",
};

export const EMPTY_INFRA: InfrastructureDraft = {
  code: "",
  name: "",
  domain: "infrastructures",
  type: "Voirie",
  location: "",
  etat: "bon",
  miseEnService: "",
  description: "",
};

/* -------------------------------- Fiches techniques -------------------------------- */

export type FicheStatut = "brouillon" | "soumis" | "en_cours" | "validee" | "rejetee";

export type FichePriorite = "haute" | "moyenne" | "basse";

export type FicheHistoriqueEntry = {
  statut: FicheStatut;
  date: string;
  auteur: string;
  commentaire?: string;
};

export type FicheTechnique = {
  id: string;
  reference: string;
  title: string;
  domain: DomainId;
  infrastructureId: string;
  type: string;
  location: string;
  date: string;
  statut: FicheStatut;
  priorite: FichePriorite;
  technicien: string;
  description: string;
  historique: FicheHistoriqueEntry[];
};

export type FicheDraft = Omit<FicheTechnique, "id">;

export const FICHE_TYPES = ["Étude", "Plan", "Devis", "Rapport", "Couche cartographique", "Autre"];

export const FICHE_STATUS_LABELS: Record<FicheStatut, string> = {
  brouillon: "Brouillon",
  soumis: "Soumise",
  en_cours: "En instruction",
  validee: "Validée",
  rejetee: "Rejetée",
};

export const ficheStatusClasses: Record<FicheStatut, string> = {
  brouillon: "bg-slate-100 text-slate-600 ring-slate-200",
  soumis: "bg-sky-50 text-sky-700 ring-sky-100",
  en_cours: "bg-amber-50 text-amber-700 ring-amber-100",
  validee: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  rejetee: "bg-red-50 text-red-700 ring-red-100",
};

export const PRIORITE_LABELS: Record<FichePriorite, string> = {
  haute: "Haute",
  moyenne: "Moyenne",
  basse: "Basse",
};

export const prioriteClasses: Record<FichePriorite, string> = {
  haute: "bg-red-50 text-red-700 ring-red-100",
  moyenne: "bg-amber-50 text-amber-700 ring-amber-100",
  basse: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const EMPTY_FICHE: FicheDraft = {
  reference: "",
  title: "",
  domain: "infrastructures",
  infrastructureId: "",
  type: "Étude",
  location: "",
  date: new Date().toISOString().slice(0, 10),
  statut: "brouillon",
  priorite: "moyenne",
  technicien: "",
  description: "",
  historique: [],
};

/* ----------------------------------- Projets ----------------------------------- */

export type ProjetStatut = "planifie" | "en_cours" | "suspendu" | "termine";

export type Projet = {
  id: string;
  name: string;
  domain: DomainId;
  type: string;
  location: string;
  budget: number;
  startDate: string;
  endDate: string;
  statut: ProjetStatut;
  technicien: string;
  ficheId: string;
  description: string;
};

export type ProjetDraft = Omit<Projet, "id">;

export const PROJET_TYPES = ["Aménagement", "Construction", "Réhabilitation", "Voirie", "Assainissement", "Entretien", "Autre"];

export const PROJET_STATUS_LABELS: Record<ProjetStatut, string> = {
  planifie: "Planifié",
  en_cours: "En cours",
  suspendu: "Suspendu",
  termine: "Terminé",
};

export const projetStatusClasses: Record<ProjetStatut, string> = {
  planifie: "bg-slate-100 text-slate-600 ring-slate-200",
  en_cours: "bg-amber-50 text-amber-700 ring-amber-100",
  suspendu: "bg-red-50 text-red-700 ring-red-100",
  termine: "bg-emerald-50 text-emerald-700 ring-emerald-100",
};

export const EMPTY_PROJET: ProjetDraft = {
  name: "",
  domain: "routes",
  type: "Aménagement",
  location: "",
  budget: 0,
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  statut: "planifie",
  technicien: "",
  ficheId: "",
  description: "",
};

/* --------------------------------- Utilitaires --------------------------------- */

export const createId = (prefix: string) =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const formatBudget = (value: number) => `${new Intl.NumberFormat("fr-FR").format(value)} Ar`;

export const formatDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");
