import { useMemo, useState } from "react";
import { Building2, CheckCircle2, FileStack, MapPinned, Pencil, Plus, Send, Trash2, Wallet, X } from "lucide-react";
import { toast } from "react-toastify";
import RoleLayout, { type RoleNavItem } from "../../components/RoleLayout";

type MontageStatut = "montage" | "soumis" | "finance" | "rejete";

type ProjetMontage = {
  id: string;
  name: string;
  bailleur: string;
  budget: number;
  depositDate: string;
  status: MontageStatut;
};

type ProjetDraft = Omit<ProjetMontage, "id">;

const STATUS_LABELS: Record<MontageStatut, string> = {
  montage: "En montage",
  soumis: "Soumis",
  finance: "Financé",
  rejete: "Rejeté",
};

const statusClasses: Record<MontageStatut, string> = {
  montage: "bg-slate-100 text-slate-600 ring-slate-200",
  soumis: "bg-amber-50 text-amber-700 ring-amber-100",
  finance: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  rejete: "bg-red-50 text-red-700 ring-red-100",
};

const EMPTY_FORM: ProjetDraft = {
  name: "",
  bailleur: "",
  budget: 0,
  depositDate: new Date().toISOString().slice(0, 10),
  status: "montage",
};

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `montage-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatBudget = (value: number) => `${new Intl.NumberFormat("fr-FR").format(value)} Ar`;
const formatDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

const navItems: RoleNavItem[] = [
  { to: "/montage-projet", label: "Projets en montage", icon: FileStack, hint: "Préparation des dossiers", exact: true },
  { to: "/carte-toliara", label: "Carte Toliara 1", icon: MapPinned, hint: "Localisation des infrastructures" },
];

function ProjetModal({
  initial,
  onClose,
  onSubmit,
}: {
  initial: ProjetMontage | null;
  onClose: () => void;
  onSubmit: (values: ProjetDraft) => void;
}) {
  const [form, setForm] = useState<ProjetDraft>(initial ? { ...initial } : EMPTY_FORM);
  const [errors, setErrors] = useState<{ name?: string; budget?: string }>({});

  const validate = () => {
    const next: { name?: string; budget?: string } = {};
    if (!form.name.trim()) next.name = "Le nom du projet est requis.";
    else if (form.name.trim().length < 3) next.name = "Au moins 3 caractères.";
    if (Number.isNaN(form.budget) || form.budget < 0) next.budget = "Budget invalide.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      name: form.name.trim(),
      bailleur: form.bailleur.trim(),
      budget: Math.max(0, Math.round(form.budget)),
      depositDate: form.depositDate,
      status: form.status,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{initial ? "Modifier le projet" : "Nouveau projet en montage"}</h3>
            <p className="mt-0.5 text-xs text-slate-500">Renseignez les informations du dossier de montage.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="mt-name">Nom du projet</label>
            <input
              id="mt-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex. Assainissement quartier Nord"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="mt-bailleur">Bailleur / financeur</label>
              <input
                id="mt-bailleur"
                value={form.bailleur}
                onChange={(e) => setForm((f) => ({ ...f, bailleur: e.target.value }))}
                placeholder="Ex. Banque Mondiale"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="mt-date">Date de dépôt</label>
              <input
                id="mt-date"
                type="date"
                value={form.depositDate}
                onChange={(e) => setForm((f) => ({ ...f, depositDate: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="mt-budget">Budget (Ar)</label>
              <input
                id="mt-budget"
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
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="mt-status">Statut</label>
              <select
                id="mt-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as MontageStatut }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                <option value="montage">En montage</option>
                <option value="soumis">Soumis</option>
                <option value="finance">Financé</option>
                <option value="rejete">Rejeté</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              {initial ? "Enregistrer" : "Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MontageProjetDashboard() {
  const [projets, setProjets] = useState<ProjetMontage[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProjetMontage | null>(null);

  const stats = useMemo(() => {
    const soumis = projets.filter((p) => p.status === "soumis").length;
    const finances = projets.filter((p) => p.status === "finance").length;
    const budget = projets.reduce((sum, p) => sum + p.budget, 0);
    return { total: projets.length, soumis, finances, budget };
  }, [projets]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (projet: ProjetMontage) => {
    setEditing(projet);
    setModalOpen(true);
  };

  const upsert = (values: ProjetDraft) => {
    if (editing) {
      setProjets((prev) => prev.map((p) => (p.id === editing.id ? { ...p, ...values } : p)));
      toast.success("Projet mis à jour (local)");
    } else {
      setProjets((prev) => [{ id: createId(), ...values }, ...prev]);
      toast.success("Projet ajouté (local)");
    }
    setModalOpen(false);
    setEditing(null);
  };

  const setStatut = (id: string, status: MontageStatut) => {
    setProjets((prev) => prev.map((p) => (p.id === id ? { ...p, status } : p)));
    toast.success(status === "soumis" ? "Projet soumis (local)" : "Projet mis à jour (local)");
  };

  const remove = (id: string) => {
    setProjets((prev) => prev.filter((p) => p.id !== id));
    toast.success("Projet retiré (local)");
  };

  const cards = [
    { label: "Projets", value: String(stats.total), icon: FileStack, tone: "bg-slate-100 text-slate-600" },
    { label: "Soumis", value: String(stats.soumis), icon: Send, tone: "bg-amber-50 text-amber-700" },
    { label: "Financés", value: String(stats.finances), icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Budget total", value: formatBudget(stats.budget), icon: Wallet, tone: "bg-sky-50 text-sky-700" },
  ];

  return (
    <RoleLayout title="Projets en montage" roleLabel="Montage projet" navItems={navItems} tone="emerald">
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
            <h2 className="text-base font-semibold text-slate-900">Dossiers de montage</h2>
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
                  {["Projet", "Bailleur", "Budget", "Dépôt", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 5 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <Building2 className="h-6 w-6 text-slate-300" />
                        <span>Aucun projet en montage.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  projets.map((projet) => (
                    <tr key={projet.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-800">{projet.name}</td>
                      <td className="px-4 py-3 text-slate-600">{projet.bailleur || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatBudget(projet.budget)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(projet.depositDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusClasses[projet.status]}`}>
                          {STATUS_LABELS[projet.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStatut(projet.id, "soumis")}
                            disabled={projet.status === "soumis" || projet.status === "finance"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-amber-600 hover:border-amber-200 hover:bg-amber-50 disabled:opacity-40"
                            title="Soumettre"
                          >
                            <Send className="h-4 w-4" />
                          </button>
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
    </RoleLayout>
  );
}
