import { useState } from "react";
import { FilePlus2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import AdminLayout from "./AdminLayout";

type FicheStatus = "brouillon" | "en_cours" | "validee";

type Fiche = {
  id: string;
  reference: string;
  title: string;
  type: string;
  location: string;
  date: string;
  status: FicheStatus;
  description: string;
};

type FicheDraft = Omit<Fiche, "id">;

const FICHE_TYPES = ["Étude", "Plan", "Couche cartographique", "Rapport", "Autre"];

const STATUS_LABELS: Record<FicheStatus, string> = {
  brouillon: "Brouillon",
  en_cours: "En cours",
  validee: "Validée",
};

const EMPTY_FORM: FicheDraft = {
  reference: "",
  title: "",
  type: "Étude",
  location: "",
  date: new Date().toISOString().slice(0, 10),
  status: "brouillon",
  description: "",
};

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `fiche-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const statusClasses: Record<FicheStatus, string> = {
  brouillon: "bg-slate-100 text-slate-600 ring-slate-200",
  en_cours: "bg-amber-50 text-amber-700 ring-amber-100",
  validee: "bg-emerald-50 text-emerald-700 ring-emerald-100",
};

function FicheModal({
  initial,
  defaultReference,
  onClose,
  onSubmit,
}: {
  initial: Fiche | null;
  defaultReference: string;
  onClose: () => void;
  onSubmit: (values: FicheDraft) => void;
}) {
  const [form, setForm] = useState<FicheDraft>(
    initial
      ? {
          reference: initial.reference,
          title: initial.title,
          type: initial.type,
          location: initial.location,
          date: initial.date,
          status: initial.status,
          description: initial.description,
        }
      : { ...EMPTY_FORM, reference: defaultReference },
  );
  const [errors, setErrors] = useState<{ title?: string; reference?: string; description?: string }>({});

  const validate = () => {
    const next: { title?: string; reference?: string; description?: string } = {};
    if (!form.title.trim()) next.title = "Le titre de la fiche est requis.";
    else if (form.title.trim().length < 3) next.title = "Au moins 3 caractères.";
    if (form.reference.length > 40) next.reference = "40 caractères maximum.";
    if (form.description.length > 500) next.description = "500 caractères maximum.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      reference: form.reference.trim() || defaultReference,
      title: form.title.trim(),
      type: form.type,
      location: form.location.trim(),
      date: form.date,
      status: form.status,
      description: form.description.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{initial ? "Modifier la fiche" : "Nouvelle fiche technique"}</h3>
            <p className="mt-0.5 text-xs text-slate-500">Renseignez les informations de la fiche technique.</p>
          </div>
          <button type="button" onClick={onClose} className="text-lg leading-none text-slate-400 hover:text-slate-700" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-reference">Référence</label>
              <input
                id="fiche-reference"
                value={form.reference}
                onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                placeholder={defaultReference}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-date">Date</label>
              <input
                id="fiche-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-title">Titre</label>
            <input
              id="fiche-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Ex. Étude de faisabilité – Lotissement"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-type">Type</label>
              <select
                id="fiche-type"
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {FICHE_TYPES.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-location">Localisation</label>
              <input
                id="fiche-location"
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="Ex. Fokontany Ambohipo"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-status">Statut</label>
            <select
              id="fiche-status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as FicheStatus }))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="brouillon">Brouillon</option>
              <option value="en_cours">En cours</option>
              <option value="validee">Validée</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="fiche-description">Description</label>
            <textarea
              id="fiche-description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={4}
              placeholder="Objet, contenu et observations de la fiche"
              className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            <div className="mt-1 flex justify-between">
              {errors.description ? <p className="text-xs text-red-600">{errors.description}</p> : <span />}
              <span className="text-[11px] text-slate-400">{form.description.length}/500</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              {initial ? "Enregistrer" : "Ajouter la fiche"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function BdluFiches() {
  const [fiches, setFiches] = useState<Fiche[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Fiche | null>(null);

  const defaultReference = `FT-${new Date().getFullYear()}-${String(fiches.length + 1).padStart(3, "0")}`;

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (fiche: Fiche) => {
    setEditing(fiche);
    setModalOpen(true);
  };

  const upsert = (values: FicheDraft) => {
    if (editing) {
      setFiches((prev) => prev.map((f) => (f.id === editing.id ? { ...f, ...values } : f)));
      toast.success("Fiche mise à jour (local)");
    } else {
      setFiches((prev) => [{ id: createId(), ...values }, ...prev]);
      toast.success("Fiche ajoutée (local)");
    }
    setModalOpen(false);
    setEditing(null);
  };

  const remove = (id: string) => {
    setFiches((prev) => prev.filter((f) => f.id !== id));
    toast.success("Fiche supprimée (local)");
  };

  return (
    <AdminLayout title="Fiches techniques">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Fiches techniques</h2>
            <p className="mt-0.5 text-xs text-slate-500">{fiches.length} fiche(s) enregistrée(s)</p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Nouvelle fiche
          </button>
        </div>

        <div className="p-5">
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Mode local : les fiches ajoutées ne sont pas encore enregistrées côté serveur (API en attente).
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Référence", "Fiche", "Type", "Localisation", "Date", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 6 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fiches.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <FilePlus2 className="h-6 w-6 text-slate-300" />
                        <span>Aucune fiche technique enregistrée.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  fiches.map((fiche) => (
                    <tr key={fiche.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{fiche.reference}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{fiche.title}</p>
                        {fiche.description ? <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{fiche.description}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{fiche.type}</td>
                      <td className="px-4 py-3 text-slate-600">{fiche.location || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{fiche.date || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusClasses[fiche.status]}`}>
                          {STATUS_LABELS[fiche.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(fiche)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            title="Modifier"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(fiche.id)}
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
        <FicheModal
          key={editing?.id ?? "new"}
          initial={editing}
          defaultReference={defaultReference}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSubmit={upsert}
        />
      )}
    </AdminLayout>
  );
}
