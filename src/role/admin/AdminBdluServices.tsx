import { useState } from "react";
import { Briefcase, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import AdminLayout from "./AdminLayout";

type ServiceStatus = "actif" | "inactif";

type Service = {
  id: string;
  name: string;
  description: string;
  manager: string;
  status: ServiceStatus;
};

type ServiceDraft = Omit<Service, "id">;

const EMPTY_FORM: ServiceDraft = {
  name: "",
  description: "",
  manager: "",
  status: "actif",
};

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `svc-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function ServiceModal({
  initial,
  onClose,
  onSubmit,
}: {
  initial: Service | null;
  onClose: () => void;
  onSubmit: (values: ServiceDraft) => void;
}) {
  const [form, setForm] = useState<ServiceDraft>(
    initial ? { name: initial.name, description: initial.description, manager: initial.manager, status: initial.status } : EMPTY_FORM,
  );
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({});

  const validate = () => {
    const next: { name?: string; description?: string } = {};
    if (!form.name.trim()) next.name = "Le nom du service est requis.";
    else if (form.name.trim().length < 2) next.name = "Au moins 2 caractères.";
    if (form.description.length > 300) next.description = "300 caractères maximum.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      name: form.name.trim(),
      description: form.description.trim(),
      manager: form.manager.trim(),
      status: form.status,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{initial ? "Modifier le service" : "Nouveau service"}</h3>
            <p className="mt-0.5 text-xs text-slate-500">Renseignez les informations du service BDLU.</p>
          </div>
          <button type="button" onClick={onClose} className="text-lg leading-none text-slate-400 hover:text-slate-700" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="svc-name">Nom du service</label>
            <input
              id="svc-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex. Bureau BDLU"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="svc-manager">Responsable</label>
            <input
              id="svc-manager"
              value={form.manager}
              onChange={(e) => setForm((f) => ({ ...f, manager: e.target.value }))}
              placeholder="Nom du responsable"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="svc-status">Statut</label>
            <select
              id="svc-status"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as ServiceStatus }))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="actif">Actif</option>
              <option value="inactif">Inactif</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600" htmlFor="svc-description">Description</label>
            <textarea
              id="svc-description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
              placeholder="Rôle et missions du service"
              className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
            <div className="mt-1 flex justify-between">
              {errors.description ? <p className="text-xs text-red-600">{errors.description}</p> : <span />}
              <span className="text-[11px] text-slate-400">{form.description.length}/300</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
              {initial ? "Enregistrer" : "Ajouter"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminBdluServices() {
  const [services, setServices] = useState<Service[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditing(service);
    setModalOpen(true);
  };

  const upsert = (values: ServiceDraft) => {
    if (editing) {
      setServices((prev) => prev.map((s) => (s.id === editing.id ? { ...s, ...values } : s)));
      toast.success("Service mis à jour (local)");
    } else {
      setServices((prev) => [{ id: createId(), ...values }, ...prev]);
      toast.success("Service ajouté (local)");
    }
    setModalOpen(false);
    setEditing(null);
  };

  const remove = (id: string) => {
    setServices((prev) => prev.filter((s) => s.id !== id));
    toast.success("Service supprimé (local)");
  };

  return (
    <AdminLayout title="Services BDLU">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Gestion des services</h2>
            <p className="mt-0.5 text-xs text-slate-500">{services.length} service(s) enregistré(s)</p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Nouveau service
          </button>
        </div>

        <div className="p-5">
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Mode local : les services ajoutés ne sont pas encore enregistrés côté serveur (API en attente).
          </p>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Service", "Responsable", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-5 py-3 text-xs font-semibold uppercase tracking-wide ${i === 3 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <Briefcase className="h-6 w-6 text-slate-300" />
                        <span>Aucun service enregistré.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  services.map((service) => (
                    <tr key={service.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800">{service.name}</p>
                        {service.description ? <p className="mt-0.5 text-xs text-slate-500">{service.description}</p> : null}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{service.manager || "Non défini"}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${
                            service.status === "actif"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-100"
                              : "bg-slate-100 text-slate-600 ring-slate-200"
                          }`}
                        >
                          {service.status === "actif" ? "Actif" : "Inactif"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(service)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            title="Modifier"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(service.id)}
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
        <ServiceModal
          key={editing?.id ?? "new"}
          initial={editing}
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
