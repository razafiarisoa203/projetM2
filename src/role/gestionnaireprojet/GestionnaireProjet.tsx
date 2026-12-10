import { useEffect, useState } from "react";
import { FilePlus2, FolderKanban, LayoutDashboard, Layers3, MapPinned } from "lucide-react";
import { toast } from "react-toastify";
import GestionnaireProjetLayout, { type GestionnaireTab } from "./GestionnaireProjetLayout";
import DashboardPanel from "./DashboardPanel";
import InfrastructuresPanel from "./InfrastructuresPanel";
import FichesPanel from "./FichesPanel";
import ProjetsPanel from "./ProjetsPanel";
import CarteToliaraPanel from "../../components/map/CarteToliaraPanel";
import {
  createId,
  type FicheDraft,
  type FicheTechnique,
  type Infrastructure,
  type InfrastructureDraft,
  type Projet,
  type ProjetDraft,
} from "./types";
import { loadProjectStore, saveProjectStore, type ProjectStore } from "../../services/store/projectStore";

type TabKey = "dashboard" | "infrastructures" | "carte" | "fiches" | "projets";

export default function GestionnaireProjet() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [store, setStore] = useState<ProjectStore>(loadProjectStore);

  const { infrastructures, fiches, projets } = store;

  useEffect(() => {
    saveProjectStore(store);
  }, [store]);

  const year = new Date().getFullYear();
  const nextInfraCode = `INF-${year}-${String(infrastructures.length + 1).padStart(3, "0")}`;
  const nextFicheReference = `FT-${year}-${String(fiches.length + 1).padStart(3, "0")}`;

  const tabs: GestionnaireTab[] = [
    { key: "dashboard", label: "Tableau de bord", icon: LayoutDashboard, hint: "Vue d'ensemble" },
    { key: "infrastructures", label: "Infrastructures", icon: Layers3, hint: "Saisie et mise à jour", badge: infrastructures.length },
    { key: "carte", label: "Carte Toliara 1", icon: MapPinned, hint: "Soumission sur la carte" },
    { key: "fiches", label: "Fiches techniques", icon: FilePlus2, hint: "Montage des fiches", badge: fiches.length },
    { key: "projets", label: "Projets", icon: FolderKanban, hint: "Montage et suivi", badge: projets.length },
  ];

  const saveInfrastructure = (draft: InfrastructureDraft, editing: Infrastructure | null) => {
    if (editing) {
      setStore((s) => ({
        ...s,
        infrastructures: s.infrastructures.map((i) => (i.id === editing.id ? { ...i, ...draft } : i)),
      }));
      toast.success("Infrastructure mise à jour");
    } else {
      setStore((s) => ({ ...s, infrastructures: [{ id: createId("infra"), ...draft }, ...s.infrastructures] }));
      toast.success("Infrastructure ajoutée");
    }
  };

  const deleteInfrastructure = (id: string) => {
    setStore((s) => ({
      ...s,
      infrastructures: s.infrastructures.filter((i) => i.id !== id),
      fiches: s.fiches.map((f) => (f.infrastructureId === id ? { ...f, infrastructureId: "" } : f)),
    }));
    toast.success("Infrastructure supprimée");
  };

  const saveFiche = (draft: FicheDraft, editing: FicheTechnique | null) => {
    if (editing) {
      const changed = editing.statut !== draft.statut;
      const entry = changed
        ? [{ statut: draft.statut, date: new Date().toISOString(), auteur: "Gestionnaire de projet", commentaire: "Statut mis à jour" }]
        : [];
      setStore((s) => ({
        ...s,
        fiches: s.fiches.map((f) =>
          f.id === editing.id ? { ...f, ...draft, historique: [...entry, ...f.historique] } : f,
        ),
      }));
      toast.success("Fiche technique mise à jour");
    } else {
      const entry = {
        statut: draft.statut,
        date: new Date().toISOString(),
        auteur: "Gestionnaire de projet",
        commentaire: "Création de la fiche",
      };
      setStore((s) => ({
        ...s,
        fiches: [{ id: createId("fiche"), ...draft, historique: [entry] }, ...s.fiches],
      }));
      toast.success("Fiche technique ajoutée");
    }
  };

  const submitFiche = (fiche: FicheTechnique) => {
    const entry = {
      statut: "soumis" as const,
      date: new Date().toISOString(),
      auteur: "Gestionnaire de projet",
      commentaire: "Soumission à la SLC pour instruction",
    };
    setStore((s) => ({
      ...s,
      fiches: s.fiches.map((f) =>
        f.id === fiche.id ? { ...f, statut: "soumis", historique: [entry, ...f.historique] } : f,
      ),
    }));
    toast.success("Fiche soumise à la SLC");
  };

  const deleteFiche = (id: string) => {
    setStore((s) => ({
      ...s,
      fiches: s.fiches.filter((f) => f.id !== id),
      projets: s.projets.map((p) => (p.ficheId === id ? { ...p, ficheId: "" } : p)),
    }));
    toast.success("Fiche technique supprimée");
  };

  const saveProjet = (draft: ProjetDraft, editing: Projet | null) => {
    if (editing) {
      setStore((s) => ({
        ...s,
        projets: s.projets.map((p) => (p.id === editing.id ? { ...p, ...draft } : p)),
      }));
      toast.success("Projet mis à jour");
    } else {
      setStore((s) => ({ ...s, projets: [{ id: createId("projet"), ...draft }, ...s.projets] }));
      toast.success("Projet créé");
    }
  };

  const deleteProjet = (id: string) => {
    setStore((s) => ({ ...s, projets: s.projets.filter((p) => p.id !== id) }));
    toast.success("Projet supprimé");
  };

  const titles: Record<TabKey, string> = {
    dashboard: "Tableau de bord & projets",
    infrastructures: "Infrastructures",
    carte: "Carte de Toliara 1",
    fiches: "Fiches techniques",
    projets: "Projets",
  };

  return (
    <GestionnaireProjetLayout title={titles[activeTab]} tabs={tabs} activeTab={activeTab} onTabChange={(k) => setActiveTab(k as TabKey)}>
      {activeTab === "dashboard" && (
        <DashboardPanel infrastructures={infrastructures} fiches={fiches} projets={projets} />
      )}
      {activeTab === "infrastructures" && (
        <InfrastructuresPanel
          infrastructures={infrastructures}
          onSave={saveInfrastructure}
          onDelete={deleteInfrastructure}
          nextCode={nextInfraCode}
        />
      )}
      {activeTab === "carte" && (
        <CarteToliaraPanel
          infrastructures={infrastructures}
          onAdd={(draft) => saveInfrastructure(draft, null)}
        />
      )}
      {activeTab === "fiches" && (
        <FichesPanel
          fiches={fiches}
          infrastructures={infrastructures}
          onSave={saveFiche}
          onSubmitFiche={submitFiche}
          onDelete={deleteFiche}
          nextReference={nextFicheReference}
        />
      )}
      {activeTab === "projets" && (
        <ProjetsPanel projets={projets} fiches={fiches} onSave={saveProjet} onDelete={deleteProjet} />
      )}
    </GestionnaireProjetLayout>
  );
}
