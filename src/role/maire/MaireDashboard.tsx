import { useMemo, useState } from "react";
import { CheckCircle2, FileText, Gavel, MapPinned, Plus, Trash2, X, XCircle } from "lucide-react";
import { toast } from "react-toastify";
import RoleLayout, { type RoleNavItem } from "../../components/RoleLayout";

type DemandeStatut = "en_attente" | "approuve" | "rejete";

type Demande = {
  id: string;
  reference: string;
  type: string;
  demandeur: string;
  location: string;
  date: string;
  statut: DemandeStatut;
  observation: string;
};

type DemandeDraft = Omit<Demande, "id" | "statut">;

const DEMANDE_TYPES = [
  "Permis de construire",
  "Permis de remblayage",
  "Alignement",
  "Prescription d'urbanisme",
  "Autre",
];

const STATUS_LABELS: Record<DemandeStatut, string> = {
  en_attente: "En attente",
  approuve: "Approuvée",
  rejete: "Rejetée",
};

const statusClasses: Record<DemandeStatut, string> = {
  en_attente: "bg-amber-50 text-amber-700 ring-amber-100",
  approuve: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  rejete: "bg-red-50 text-red-700 ring-red-100",
};

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `demande-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

const navItems: RoleNavItem[] = [
  { to: "/maire", label: "Demandes à statuer", icon: Gavel, hint: "Validation des dossiers", exact: true },
  { to: "/carte-toliara", label: "Carte Toliara 1", icon: MapPinned, hint: "Localisation des infrastructures" },
];

function DemandeModal({
  defaultReference,
  onClose,
  onSubmit,
}: {
  defaultReference: string;
  onClose: () => void;
  onSubmit: (values: DemandeDraft) => void;
}) {
  const [form, setForm] = useState<DemandeDraft>({
    reference: defaultReference,
    type: DEMANDE_TYPES[0],
    demandeur: "",
    location: "",
    date: new Date().toISOString().slice(0, 10),
    observation: "",
  });
  const [errors, setErrors] = useState<{ demandeur?: string; reference?: string }>({});

  const validate = () => {
    const next: { demandeur?: string; reference?: string } = {};
    if (!form.demandeur.trim()) next.demandeur = "Le demandeur est requis.";
    if (form.reference.length > 40) next.reference = "40 caractères maximum.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      reference: form.reference.trim() || defaultReference,
      type: form.type,
      demandeur: form.demandeur.trim(),
      location: form.location.trim(),
      date: form.date,
      observation: form.observation.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Nouvelle demande</h3>
            <p className="mt-0.5 text-xs text-slate-500">Enregistrer une demande à statuer.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="dm-ref">Référence</label>
              <input
                id="dm-ref"
                value={form.reference}
                onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                placeholder={defaultReference}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
              {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="dm-date">Date</label>
              <input
                id="dm-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="dm-type">Type de demande</label>
            <select
              id="dm-type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            >
              {DEMANDE_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="dm-demandeur">Demandeur</label>
              <input
                id="dm-demandeur"
                value={form.demandeur}
                onChange={(e) => setForm((f) => ({ ...f, demandeur: e.target.value }))}
                placeholder="Nom du demandeur"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
              {errors.demandeur && <p className="mt-1 text-xs text-red-600">{errors.demandeur}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="dm-location">Localisation</label>
              <input
                id="dm-location"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="Ex. Fokontany Ambohipo"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="dm-observer">Observation</label>
            <textarea
              id="dm-observer"
              value={form.observation}
              onChange={(e) => setForm((f) => ({ ...f, observation: e.target.value }))}
              rows={3}
              placeholder="Remarques éventuelles"
              className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700">
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function MaireDashboard() {
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const defaultReference = `DM-${new Date().getFullYear()}-${String(demandes.length + 1).padStart(3, "0")}`;

  const stats = useMemo(() => {
    const enAttente = demandes.filter((d) => d.statut === "en_attente").length;
    const approuvees = demandes.filter((d) => d.statut === "approuve").length;
    const rejetees = demandes.filter((d) => d.statut === "rejete").length;
    return { total: demandes.length, enAttente, approuvees, rejetees };
  }, [demandes]);

  const addDemande = (values: DemandeDraft) => {
    setDemandes((prev) => [{ id: createId(), statut: "en_attente", ...values }, ...prev]);
    toast.success("Demande enregistrée (local)");
    setModalOpen(false);
  };

  const decide = (id: string, statut: DemandeStatut) => {
    setDemandes((prev) => prev.map((d) => (d.id === id ? { ...d, statut } : d)));
    toast.success(statut === "approuve" ? "Demande approuvée (local)" : "Demande rejetée (local)");
  };

  const remove = (id: string) => {
    setDemandes((prev) => prev.filter((d) => d.id !== id));
    toast.success("Demande supprimée (local)");
  };

  const cards = [
    { label: "Demandes", value: String(stats.total), icon: FileText, tone: "bg-slate-100 text-slate-600" },
    { label: "En attente", value: String(stats.enAttente), icon: Gavel, tone: "bg-amber-50 text-amber-700" },
    { label: "Approuvées", value: String(stats.approuvees), icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Rejetées", value: String(stats.rejetees), icon: XCircle, tone: "bg-red-50 text-red-700" },
  ];

  return (
    <RoleLayout title="Demandes à statuer" roleLabel="Maire" navItems={navItems} tone="amber">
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
            <h2 className="text-base font-semibold text-slate-900">Demandes à statuer</h2>
            <p className="mt-0.5 text-xs text-slate-500">{demandes.length} demande(s)</p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Nouvelle demande
          </button>
        </div>

        <div className="p-5">
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Mode local : les demandes ne sont pas encore enregistrées côté serveur (API en attente).
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Référence", "Type", "Demandeur", "Localisation", "Date", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 6 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {demandes.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <Gavel className="h-6 w-6 text-slate-300" />
                        <span>Aucune demande enregistrée.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  demandes.map((demande) => (
                    <tr key={demande.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{demande.reference}</td>
                      <td className="px-4 py-3 text-slate-600">{demande.type}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{demande.demandeur}</p>
                        {demande.observation ? <p className="mt-0.5 text-xs text-slate-500">{demande.observation}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{demande.location || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(demande.date)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusClasses[demande.statut]}`}>
                          {STATUS_LABELS[demande.statut]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => decide(demande.id, "approuve")}
                            disabled={demande.statut === "approuve"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50 disabled:opacity-40"
                            title="Approuver"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => decide(demande.id, "rejete")}
                            disabled={demande.statut === "rejete"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-amber-600 hover:border-amber-200 hover:bg-amber-50 disabled:opacity-40"
                            title="Rejeter"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(demande.id)}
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
        <DemandeModal
          defaultReference={defaultReference}
          onClose={() => setModalOpen(false)}
          onSubmit={addDemande}
        />
      )}
    </RoleLayout>
  );
}
