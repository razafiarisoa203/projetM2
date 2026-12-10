import { useMemo, useState } from "react";
import { ClipboardCheck, FilePlus2, FileText, Inbox, MapPinned, Plus, Send, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import RoleLayout, { type RoleNavItem } from "../../components/RoleLayout";
import SlcFichesPanel from "./SlcFichesPanel";
import CarteToliaraPanel from "../../components/map/CarteToliaraPanel";

type DossierStatut = "recu" | "en_instruction" | "transmis";

type Dossier = {
  id: string;
  reference: string;
  type: string;
  demandeur: string;
  fokontany: string;
  date: string;
  statut: DossierStatut;
};

type DossierDraft = Omit<Dossier, "id" | "statut">;

const DOSSIER_TYPES = [
  "Permis de construire",
  "Permis de remblayage",
  "Alignement",
  "Prescription d'urbanisme",
  "Réclamation",
  "Autre",
];

const STATUS_LABELS: Record<DossierStatut, string> = {
  recu: "Reçu",
  en_instruction: "En instruction",
  transmis: "Transmis",
};

const statusClasses: Record<DossierStatut, string> = {
  recu: "bg-slate-100 text-slate-600 ring-slate-200",
  en_instruction: "bg-sky-50 text-sky-700 ring-sky-100",
  transmis: "bg-emerald-50 text-emerald-700 ring-emerald-100",
};

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `dossier-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const formatDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR") : "—");

const navItems: RoleNavItem[] = [
  { to: "/slc", label: "Dossiers reçus", icon: Inbox, hint: "Réception et instruction", exact: true },
];

function DossierModal({
  defaultReference,
  onClose,
  onSubmit,
}: {
  defaultReference: string;
  onClose: () => void;
  onSubmit: (values: DossierDraft) => void;
}) {
  const [form, setForm] = useState<DossierDraft>({
    reference: defaultReference,
    type: DOSSIER_TYPES[0],
    demandeur: "",
    fokontany: "",
    date: new Date().toISOString().slice(0, 10),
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
      fokontany: form.fokontany.trim(),
      date: form.date,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Nouveau dossier</h3>
            <p className="mt-0.5 text-xs text-slate-500">Enregistrer un dossier reçu au service.</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="ds-ref">Référence</label>
              <input
                id="ds-ref"
                value={form.reference}
                onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                placeholder={defaultReference}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="ds-date">Date de réception</label>
              <input
                id="ds-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="ds-type">Type de dossier</label>
            <select
              id="ds-type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            >
              {DOSSIER_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="ds-demandeur">Demandeur</label>
              <input
                id="ds-demandeur"
                value={form.demandeur}
                onChange={(e) => setForm((f) => ({ ...f, demandeur: e.target.value }))}
                placeholder="Nom du demandeur"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              {errors.demandeur && <p className="mt-1 text-xs text-red-600">{errors.demandeur}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="ds-fokontany">Fokontany</label>
              <input
                id="ds-fokontany"
                value={form.fokontany}
                onChange={(e) => setForm((f) => ({ ...f, fokontany: e.target.value }))}
                placeholder="Ex. Ambohipo"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700">
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SlcDashboard() {
  const [section, setSection] = useState<"dossiers" | "fiches" | "carte">("dossiers");
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const defaultReference = `SLC-${new Date().getFullYear()}-${String(dossiers.length + 1).padStart(3, "0")}`;

  const stats = useMemo(() => {
    const enInstruction = dossiers.filter((d) => d.statut === "en_instruction").length;
    const transmis = dossiers.filter((d) => d.statut === "transmis").length;
    const recus = dossiers.filter((d) => d.statut === "recu").length;
    return { total: dossiers.length, recus, enInstruction, transmis };
  }, [dossiers]);

  const addDossier = (values: DossierDraft) => {
    setDossiers((prev) => [{ id: createId(), statut: "recu", ...values }, ...prev]);
    toast.success("Dossier enregistré (local)");
    setModalOpen(false);
  };

  const setStatut = (id: string, statut: DossierStatut) => {
    setDossiers((prev) => prev.map((d) => (d.id === id ? { ...d, statut } : d)));
    toast.success(statut === "transmis" ? "Dossier transmis (local)" : "Dossier en instruction (local)");
  };

  const remove = (id: string) => {
    setDossiers((prev) => prev.filter((d) => d.id !== id));
    toast.success("Dossier supprimé (local)");
  };

  const cards = [
    { label: "Dossiers", value: String(stats.total), icon: FileText, tone: "bg-slate-100 text-slate-600" },
    { label: "Reçus", value: String(stats.recus), icon: Inbox, tone: "bg-sky-50 text-sky-700" },
    { label: "En instruction", value: String(stats.enInstruction), icon: ClipboardCheck, tone: "bg-amber-50 text-amber-700" },
    { label: "Transmis", value: String(stats.transmis), icon: Send, tone: "bg-emerald-50 text-emerald-700" },
  ];

  const tabs = [
    { key: "dossiers" as const, label: "Dossiers reçus", icon: Inbox },
    { key: "fiches" as const, label: "Fiches techniques", icon: FilePlus2 },
    { key: "carte" as const, label: "Carte Toliara 1", icon: MapPinned },
  ];

  const sectionTitle =
    section === "dossiers" ? "Dossiers reçus" : section === "fiches" ? "Fiches techniques" : "Carte de Toliara 1";

  return (
    <RoleLayout title={sectionTitle} roleLabel="SLC" navItems={navItems} tone="sky">
      <div className="mb-6 inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                active ? "bg-sky-600 text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {section === "fiches" ? (
        <SlcFichesPanel />
      ) : section === "carte" ? (
        <CarteToliaraPanel />
      ) : (
        <>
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
            <h2 className="text-base font-semibold text-slate-900">Dossiers reçus</h2>
            <p className="mt-0.5 text-xs text-slate-500">{dossiers.length} dossier(s)</p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700"
          >
            <Plus className="h-4 w-4" />
            Nouveau dossier
          </button>
        </div>

        <div className="p-5">
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Mode local : les dossiers ne sont pas encore enregistrés côté serveur (API en attente).
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Référence", "Type", "Demandeur", "Fokontany", "Reçu le", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 6 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dossiers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <Inbox className="h-6 w-6 text-slate-300" />
                        <span>Aucun dossier reçu.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  dossiers.map((dossier) => (
                    <tr key={dossier.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{dossier.reference}</td>
                      <td className="px-4 py-3 text-slate-600">{dossier.type}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{dossier.demandeur}</td>
                      <td className="px-4 py-3 text-slate-600">{dossier.fokontany || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(dossier.date)}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusClasses[dossier.statut]}`}>
                          {STATUS_LABELS[dossier.statut]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setStatut(dossier.id, "en_instruction")}
                            disabled={dossier.statut !== "recu"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-sky-600 hover:border-sky-200 hover:bg-sky-50 disabled:opacity-40"
                            title="Mettre en instruction"
                          >
                            <ClipboardCheck className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatut(dossier.id, "transmis")}
                            disabled={dossier.statut === "transmis"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50 disabled:opacity-40"
                            title="Transmettre"
                          >
                            <Send className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(dossier.id)}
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
        <DossierModal
          defaultReference={defaultReference}
          onClose={() => setModalOpen(false)}
          onSubmit={addDossier}
        />
      )}
        </>
      )}
    </RoleLayout>
  );
}
