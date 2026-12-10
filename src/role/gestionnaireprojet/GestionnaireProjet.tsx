import { useMemo, useState } from "react";
import { CalendarDays, FolderKanban, Pencil, Plus, Trash2, Wallet, X } from "lucide-react";
import { toast } from "react-toastify";
import GestionnaireProjetLayout from "./GestionnaireProjetLayout";

type ProjetStatut = "planifie" | "en_cours" | "suspendu" | "termine";

type Projet = {
  id: string;
  name: string;
  type: string;
  location: string;
  budget: number;
  startDate: string;
  endDate: string;
  status: ProjetStatut;
};

type ProjetDraft = Omit<Projet, "id">;

const PROJET_TYPES = ["Aménagement", "Construction", "Remblai", "Voirie", "Assainissement", "Autre"];

const STATUS_LABELS: Record<ProjetStatut, string> = {
  planifie: "Planifié",
  en_cours: "En cours",
  suspendu: "Suspendu",
  termine: "Terminé",
};

const statusClasses: Record<ProjetStatut, string> = {
  planifie: "bg-slate-100 text-slate-600 ring-slate-200",
  en_cours: "bg-amber-50 text-amber-700 ring-amber-100",
  suspendu: "bg-red-50 text-red-700 ring-red-100",
  termine: "bg-emerald-50 text-emerald-700 ring-emerald-100",
};

const EMPTY_FORM: ProjetDraft = {
  name: "",
  type: "Aménagement",
  location: "",
  budget: 0,
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  status: "planifie",
};

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `projet-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatBudget = (value: number) => `${new Intl.NumberFormat("fr-FR").format(value)} Ar`;

const formatDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

function ProjetModal({
  initial,
  onClose,
  onSubmit,
}: {
  initial: Projet | null;
  onClose: () => void;
  onSubmit: (values: ProjetDraft) => void;
}) {
  const [form, setForm] = useState<ProjetDraft>(initial ? { ...initial } : EMPTY_FORM);
  const [errors, setErrors] = useState<{ name?: string; budget?: string; endDate?: string }>({});

  const validate = () => {
    const next: { name?: string; budget?: string; endDate?: string } = {};
    if (!form.name.trim()) next.name = "Le nom du projet est requis.";
    else if (form.name.trim().length < 3) next.name = "Au moins 3 caractères.";
    if (Number.isNaN(form.budget) || form.budget < 0) next.budget = "Budget invalide.";
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      next.endDate = "La fin doit être après le début.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      name: form.name.trim(),
      type: form.type,
      location: form.location.trim(),
      budget: Math.max(0, Math.round(form.budget)),
      startDate: form.startDate,
      endDate: form.endDate,
      status: form.status,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{initial ? "Modifier le projet" : "Nouveau projet"}</h3>
            <p className="mt-0.5 text-xs text-slate-500">Renseignez les informations du projet.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-name">Nom du projet</label>
            <input
              id="projet-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex. Réhabilitation voirie – Lot II"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-type">Type</label>
              <select
                id="projet-type"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {PROJET_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-location">Localisation</label>
              <input
                id="projet-location"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="Ex. Fokontany Ambohipo"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-budget">Budget (Ar)</label>
              <input
                id="projet-budget"
                type="number"
                min={0}
                step={1000}
                value={Number.isNaN(form.budget) ? "" : form.budget}
                onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value === "" ? 0 : Number(e.target.value) }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              {errors.budget && <p className="mt-1 text-xs text-red-600">{errors.budget}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-status">Statut</label>
              <select
                id="projet-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as ProjetStatut }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                <option value="planifie">Planifié</option>
                <option value="en_cours">En cours</option>
                <option value="suspendu">Suspendu</option>
                <option value="termine">Terminé</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-start">Date de début</label>
              <input
                id="projet-start"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="projet-end">Date de fin</label>
              <input
                id="projet-end"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              {errors.endDate && <p className="mt-1 text-xs text-red-600">{errors.endDate}</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              {initial ? "Enregistrer" : "Créer le projet"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function GestionnaireProjet() {
  const [projets, setProjets] = useState<Projet[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Projet | null>(null);

  const stats = useMemo(() => {
    const enCours = projets.filter((p) => p.status === "en_cours").length;
    const termines = projets.filter((p) => p.status === "termine").length;
    const budget = projets.reduce((sum, p) => sum + p.budget, 0);
    return { total: projets.length, enCours, termines, budget };
  }, [projets]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (projet: Projet) => {
    setEditing(projet);
    setModalOpen(true);
  };

  const upsert = (values: ProjetDraft) => {
    if (editing) {
      setProjets((prev) => prev.map((p) => (p.id === editing.id ? { ...p, ...values } : p)));
      toast.success("Projet mis à jour (local)");
    } else {
      setProjets((prev) => [{ id: createId(), ...values }, ...prev]);
      toast.success("Projet créé (local)");
    }
    setModalOpen(false);
    setEditing(null);
  };

  const remove = (id: string) => {
    setProjets((prev) => prev.filter((p) => p.id !== id));
    toast.success("Projet supprimé (local)");
  };

  const cards = [
    { label: "Projets", value: String(stats.total), icon: FolderKanban, tone: "bg-emerald-50 text-emerald-700" },
    { label: "En cours", value: String(stats.enCours), icon: CalendarDays, tone: "bg-amber-50 text-amber-700" },
    { label: "Terminés", value: String(stats.termines), icon: FolderKanban, tone: "bg-sky-50 text-sky-700" },
    { label: "Budget total", value: formatBudget(stats.budget), icon: Wallet, tone: "bg-violet-50 text-violet-700" },
  ];

  return (
    <GestionnaireProjetLayout title="Mes projets">
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-xl font-semibold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Gestion des projets</h2>
            <p className="mt-0.5 text-xs text-slate-500">{projets.length} projet(s)</p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Nouveau projet
          </button>
        </div>

        <div className="p-5">
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Mode local : les projets ne sont pas encore enregistrés côté serveur (API en attente).
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Projet", "Type", "Localisation", "Budget", "Échéance", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 6 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projets.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <FolderKanban className="h-6 w-6 text-slate-300" />
                        <span>Aucun projet enregistré.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  projets.map((projet) => (
                    <tr key={projet.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{projet.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">Début : {formatDate(projet.startDate)}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{projet.type}</td>
                      <td className="px-4 py-3 text-slate-600">{projet.location || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatBudget(projet.budget)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(projet.endDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusClasses[projet.status]}`}>
                          {STATUS_LABELS[projet.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(projet)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            title="Modifier"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(projet.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:border-red-200 hover:bg-red-50"
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <ProjetModal
          key={editing?.id ?? "new"}
          initial={editing}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSubmit={upsert}
        />
      )}
    </GestionnaireProjetLayout>
  );
}
