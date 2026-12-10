import { useMemo, useState } from "react";
import { Building2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  DOMAINS,
  EMPTY_INFRA,
  ETAT_LABELS,
  INFRA_TYPES,
  etatClasses,
  formatDate,
  getDomain,
  type DomainId,
  type InfraEtat,
  type Infrastructure,
  type InfrastructureDraft,
} from "./types";
import { Badge, EmptyState, Field, IconButton, LocalModeNotice, Modal, ModalFooter, inputClass, textareaClass } from "./ui";

type Props = {
  infrastructures: Infrastructure[];
  onSave: (draft: InfrastructureDraft, editing: Infrastructure | null) => void;
  onDelete: (id: string) => void;
  nextCode: string;
};

function InfraModal({
  initial,
  nextCode,
  onClose,
  onSubmit,
}: {
  initial: Infrastructure | null;
  nextCode: string;
  onClose: () => void;
  onSubmit: (values: InfrastructureDraft) => void;
}) {
  const [form, setForm] = useState<InfrastructureDraft>(
    initial ? { ...initial } : { ...EMPTY_INFRA, code: nextCode },
  );
  const [errors, setErrors] = useState<{ code?: string; name?: string }>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: { code?: string; name?: string } = {};
    if (!form.code.trim()) next.code = "Le code est requis.";
    if (!form.name.trim()) next.name = "Le nom est requis.";
    else if (form.name.trim().length < 3) next.name = "Au moins 3 caractères.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit({
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
    });
  };

  return (
    <Modal
      title={initial ? "Mettre à jour l'infrastructure" : "Nouvelle infrastructure"}
      subtitle="Saisissez les informations de l'infrastructure."
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="infra-code" error={errors.code}>
            <input id="infra-code" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} placeholder="Ex. INF-2026-001" className={inputClass} />
          </Field>
          <Field label="Nom de l'infrastructure" htmlFor="infra-name" error={errors.name}>
            <input id="infra-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ex. Route d'Ambohipo" className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Domaine / Spécialité" htmlFor="infra-domain">
            <select id="infra-domain" value={form.domain} onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value as DomainId }))} className={inputClass}>
              {DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Type" htmlFor="infra-type">
            <select id="infra-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className={inputClass}>
              {INFRA_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Localisation" htmlFor="infra-location">
            <input id="infra-location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="Ex. Fokontany Ambohipo" className={inputClass} />
          </Field>
          <Field label="Mise en service" htmlFor="infra-service">
            <input id="infra-service" type="date" value={form.miseEnService} onChange={(e) => setForm((f) => ({ ...f, miseEnService: e.target.value }))} className={inputClass} />
          </Field>
        </div>

        <Field label="État actuel" htmlFor="infra-etat">
          <select id="infra-etat" value={form.etat} onChange={(e) => setForm((f) => ({ ...f, etat: e.target.value as InfraEtat }))} className={inputClass}>
            {(Object.keys(ETAT_LABELS) as InfraEtat[]).map((etat) => (
              <option key={etat} value={etat}>{ETAT_LABELS[etat]}</option>
            ))}
          </select>
        </Field>

        <Field label="Description" htmlFor="infra-desc">
          <textarea
            id="infra-desc"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
            placeholder="Caractéristiques, observations, travaux réalisés…"
            className={textareaClass}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel={initial ? "Enregistrer" : "Ajouter l'infrastructure"} />
      </form>
    </Modal>
  );
}

export default function InfrastructuresPanel({ infrastructures, onSave, onDelete, nextCode }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Infrastructure | null>(null);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState<"all" | DomainId>("all");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return infrastructures.filter((infra) => {
      const matchDomain = domain === "all" || infra.domain === domain;
      const matchTerm =
        !term ||
        infra.name.toLowerCase().includes(term) ||
        infra.code.toLowerCase().includes(term) ||
        infra.location.toLowerCase().includes(term);
      return matchDomain && matchTerm;
    });
  }, [infrastructures, search, domain]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (infra: Infrastructure) => {
    setEditing(infra);
    setModalOpen(true);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Infrastructures</h2>
          <p className="mt-0.5 text-xs text-slate-500">Saisir et mettre à jour le patrimoine d'infrastructures.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Nouvelle infrastructure
        </button>
      </div>

      <div className="p-5">
        <LocalModeNotice />

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, code ou localisation…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select value={domain} onChange={(e) => setDomain(e.target.value as "all" | DomainId)} className={`${inputClass} sm:w-56`}>
            <option value="all">Tous les domaines</option>
            {DOMAINS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {["Code", "Infrastructure", "Domaine", "Type", "Localisation", "État", "Mise en service", "Actions"].map((h, i) => (
                  <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 7 ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <EmptyState icon={Building2} message="Aucune infrastructure enregistrée." colSpan={8} />
              ) : (
                filtered.map((infra) => {
                  const d = getDomain(infra.domain);
                  return (
                    <tr key={infra.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{infra.code}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{infra.name}</p>
                        {infra.description ? <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{infra.description}</p> : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                          {d.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{infra.type}</td>
                      <td className="px-4 py-3 text-slate-600">{infra.location || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge className={etatClasses[infra.etat]}>{ETAT_LABELS[infra.etat]}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(infra.miseEnService)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <IconButton onClick={() => openEdit(infra)} title="Mettre à jour" icon={Pencil} />
                          <IconButton onClick={() => onDelete(infra.id)} title="Supprimer" icon={Trash2} tone="red" />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <InfraModal
          key={editing?.id ?? "new-infra"}
          initial={editing}
          nextCode={nextCode}
          onClose={() => {
            setModalOpen(false);
            setEditing(null);
          }}
          onSubmit={(values) => {
            onSave(values, editing);
            setModalOpen(false);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
