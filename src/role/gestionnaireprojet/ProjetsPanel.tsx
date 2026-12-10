import { useMemo, useState } from "react";
import { CalendarDays, FolderKanban, Pencil, Plus, Search, Trash2 } from "lucide-react";
import {
  DOMAINS,
  EMPTY_PROJET,
  PROJET_STATUS_LABELS,
  PROJET_TYPES,
  formatBudget,
  formatDate,
  getDomain,
  projetStatusClasses,
  type DomainId,
  type FicheTechnique,
  type Projet,
  type ProjetDraft,
  type ProjetStatut,
} from "./types";
import { Badge, EmptyState, Field, IconButton, LocalModeNotice, Modal, ModalFooter, inputClass, textareaClass } from "./ui";

type Props = {
  projets: Projet[];
  fiches: FicheTechnique[];
  onSave: (draft: ProjetDraft, editing: Projet | null) => void;
  onDelete: (id: string) => void;
};

function ProjetModal({
  initial,
  fiches,
  onClose,
  onSubmit,
}: {
  initial: Projet | null;
  fiches: FicheTechnique[];
  onClose: () => void;
  onSubmit: (values: ProjetDraft) => void;
}) {
  const [form, setForm] = useState<ProjetDraft>(initial ? { ...initial } : { ...EMPTY_PROJET });
  const [errors, setErrors] = useState<{ name?: string; budget?: string; endDate?: string }>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: { name?: string; budget?: string; endDate?: string } = {};
    if (!form.name.trim()) next.name = "Le nom du projet est requis.";
    else if (form.name.trim().length < 3) next.name = "Au moins 3 caractères.";
    if (Number.isNaN(form.budget) || form.budget < 0) next.budget = "Budget invalide.";
    if (form.startDate && form.endDate && form.endDate < form.startDate) next.endDate = "La fin doit être après le début.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit({
      ...form,
      name: form.name.trim(),
      location: form.location.trim(),
      budget: Math.max(0, Math.round(form.budget)),
      technicien: form.technicien.trim(),
      description: form.description.trim(),
    });
  };

  return (
    <Modal
      title={initial ? "Modifier le projet" : "Nouveau projet"}
      subtitle="Assemblez le projet autour d'un domaine et d'un technicien."
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nom du projet" htmlFor="proj-name" error={errors.name}>
          <input id="proj-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ex. Réhabilitation voirie – Lot II" className={inputClass} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Domaine / Spécialité" htmlFor="proj-domain">
            <select id="proj-domain" value={form.domain} onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value as DomainId }))} className={inputClass}>
              {DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Type" htmlFor="proj-type">
            <select id="proj-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className={inputClass}>
              {PROJET_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Localisation" htmlFor="proj-location">
            <input id="proj-location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="Ex. Fokontany Ambohipo" className={inputClass} />
          </Field>
          <Field label="Technicien responsable" htmlFor="proj-tech">
            <input id="proj-tech" value={form.technicien} onChange={(e) => setForm((f) => ({ ...f, technicien: e.target.value }))} placeholder={getDomain(form.domain).technicien} className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Budget (Ar)" htmlFor="proj-budget" error={errors.budget}>
            <input
              id="proj-budget"
              type="number"
              min={0}
              step={1000}
              value={Number.isNaN(form.budget) ? "" : form.budget}
              onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value === "" ? 0 : Number(e.target.value) }))}
              className={inputClass}
            />
          </Field>
          <Field label="Statut" htmlFor="proj-statut">
            <select id="proj-statut" value={form.statut} onChange={(e) => setForm((f) => ({ ...f, statut: e.target.value as ProjetStatut }))} className={inputClass}>
              {(Object.keys(PROJET_STATUS_LABELS) as ProjetStatut[]).map((s) => (
                <option key={s} value={s}>{PROJET_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date de début" htmlFor="proj-start">
            <input id="proj-start" type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Date de fin" htmlFor="proj-end" error={errors.endDate}>
            <input id="proj-end" type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} className={inputClass} />
          </Field>
        </div>

        <Field label="Fiche technique liée" htmlFor="proj-fiche">
          <select id="proj-fiche" value={form.ficheId} onChange={(e) => setForm((f) => ({ ...f, ficheId: e.target.value }))} className={inputClass}>
            <option value="">— Aucune —</option>
            {fiches.map((fiche) => (
              <option key={fiche.id} value={fiche.id}>{fiche.reference} · {fiche.title}</option>
            ))}
          </select>
        </Field>

        <Field label="Description" htmlFor="proj-desc">
          <textarea
            id="proj-desc"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
            placeholder="Objet et observations du projet"
            className={textareaClass}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel={initial ? "Enregistrer" : "Créer le projet"} />
      </form>
    </Modal>
  );
}

export default function ProjetsPanel({ projets, fiches, onSave, onDelete }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Projet | null>(null);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState<"all" | DomainId>("all");

  const ficheById = useMemo(() => new Map(fiches.map((f) => [f.id, f])), [fiches]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return projets.filter((projet) => {
      const matchDomain = domain === "all" || projet.domain === domain;
      const matchTerm =
        !term || projet.name.toLowerCase().includes(term) || projet.location.toLowerCase().includes(term);
      return matchDomain && matchTerm;
    });
  }, [projets, search, domain]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Projets</h2>
          <p className="mt-0.5 text-xs text-slate-500">Monter et suivre les projets par domaine technique.</p>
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
        <LocalModeNotice />

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un projet…" className={`${inputClass} pl-9`} />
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
                {["Projet", "Domaine", "Technicien", "Localisation", "Budget", "Échéance", "Statut", "Actions"].map((h, i) => (
                  <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 7 ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <EmptyState icon={FolderKanban} message="Aucun projet enregistré." colSpan={8} />
              ) : (
                filtered.map((projet) => {
                  const d = getDomain(projet.domain);
                  const fiche = projet.ficheId ? ficheById.get(projet.ficheId) : undefined;
                  return (
                    <tr key={projet.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{projet.name}</p>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                          <CalendarDays className="h-3 w-3" />
                          Début : {formatDate(projet.startDate)}
                          {fiche ? <span className="ml-1 text-slate-400">· {fiche.reference}</span> : null}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                          {d.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{projet.technicien || <span className="text-slate-400">{d.technicien}</span>}</td>
                      <td className="px-4 py-3 text-slate-600">{projet.location || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatBudget(projet.budget)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(projet.endDate)}</td>
                      <td className="px-4 py-3">
                        <Badge className={projetStatusClasses[projet.statut]}>{PROJET_STATUS_LABELS[projet.statut]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <IconButton onClick={() => { setEditing(projet); setModalOpen(true); }} title="Modifier" icon={Pencil} />
                          <IconButton onClick={() => onDelete(projet.id)} title="Supprimer" icon={Trash2} tone="red" />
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
        <ProjetModal
          key={editing?.id ?? "new-projet"}
          initial={editing}
          fiches={fiches}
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
