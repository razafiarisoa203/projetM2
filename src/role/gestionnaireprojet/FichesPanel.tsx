import { useMemo, useState } from "react";
import { FilePlus2, Pencil, Plus, Search, Send, Trash2 } from "lucide-react";
import {
  DOMAINS,
  EMPTY_FICHE,
  FICHE_STATUS_LABELS,
  FICHE_TYPES,
  PRIORITE_LABELS,
  ficheStatusClasses,
  formatDate,
  getDomain,
  prioriteClasses,
  type DomainId,
  type FicheDraft,
  type FichePriorite,
  type FicheStatut,
  type FicheTechnique,
  type Infrastructure,
} from "./types";
import { Badge, EmptyState, Field, IconButton, LocalModeNotice, Modal, ModalFooter, inputClass, textareaClass } from "./ui";

type Props = {
  fiches: FicheTechnique[];
  infrastructures: Infrastructure[];
  onSave: (draft: FicheDraft, editing: FicheTechnique | null) => void;
  onSubmitFiche: (fiche: FicheTechnique) => void;
  onDelete: (id: string) => void;
  nextReference: string;
};

const GESTIONNAIRE_STATUTS: FicheStatut[] = ["brouillon", "soumis"];

function FicheModal({
  initial,
  nextReference,
  infrastructures,
  onClose,
  onSubmit,
}: {
  initial: FicheTechnique | null;
  nextReference: string;
  infrastructures: Infrastructure[];
  onClose: () => void;
  onSubmit: (values: FicheDraft) => void;
}) {
  const [form, setForm] = useState<FicheDraft>(
    initial ? { ...initial } : { ...EMPTY_FICHE, reference: nextReference },
  );
  const [errors, setErrors] = useState<{ title?: string; reference?: string }>({});

  const statutOptions = useMemo(() => {
    const base: FicheStatut[] = GESTIONNAIRE_STATUTS.includes(form.statut)
      ? [...GESTIONNAIRE_STATUTS]
      : [form.statut, ...GESTIONNAIRE_STATUTS];
    return Array.from(new Set(base));
  }, [form.statut]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: { title?: string; reference?: string } = {};
    if (!form.title.trim()) next.title = "Le titre de la fiche est requis.";
    else if (form.title.trim().length < 3) next.title = "Au moins 3 caractères.";
    if (form.reference.length > 40) next.reference = "40 caractères maximum.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit({
      ...form,
      reference: form.reference.trim() || nextReference,
      title: form.title.trim(),
      location: form.location.trim(),
      technicien: form.technicien.trim(),
      description: form.description.trim(),
    });
  };

  return (
    <Modal
      title={initial ? "Modifier la fiche technique" : "Nouvelle fiche technique"}
      subtitle="Renseignez les informations de la fiche technique."
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Référence" htmlFor="fiche-ref" error={errors.reference}>
            <input id="fiche-ref" value={form.reference} onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))} placeholder={nextReference} className={inputClass} />
          </Field>
          <Field label="Date" htmlFor="fiche-date">
            <input id="fiche-date" type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={inputClass} />
          </Field>
        </div>

        <Field label="Titre" htmlFor="fiche-title" error={errors.title}>
          <input id="fiche-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Ex. Étude de faisabilité – Voirie Lot II" className={inputClass} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Domaine / Spécialité" htmlFor="fiche-domain">
            <select id="fiche-domain" value={form.domain} onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value as DomainId }))} className={inputClass}>
              {DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Type" htmlFor="fiche-type">
            <select id="fiche-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className={inputClass}>
              {FICHE_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Infrastructure liée" htmlFor="fiche-infra">
            <select id="fiche-infra" value={form.infrastructureId} onChange={(e) => setForm((f) => ({ ...f, infrastructureId: e.target.value }))} className={inputClass}>
              <option value="">— Aucune —</option>
              {infrastructures.map((infra) => (
                <option key={infra.id} value={infra.id}>{infra.code} · {infra.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Localisation" htmlFor="fiche-location">
            <input id="fiche-location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="Ex. Fokontany Ambohipo" className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Technicien responsable" htmlFor="fiche-tech">
            <input id="fiche-tech" value={form.technicien} onChange={(e) => setForm((f) => ({ ...f, technicien: e.target.value }))} placeholder={getDomain(form.domain).technicien} className={inputClass} />
          </Field>
          <Field label="Priorité" htmlFor="fiche-priorite">
            <select id="fiche-priorite" value={form.priorite} onChange={(e) => setForm((f) => ({ ...f, priorite: e.target.value as FichePriorite }))} className={inputClass}>
              {(Object.keys(PRIORITE_LABELS) as FichePriorite[]).map((p) => (
                <option key={p} value={p}>{PRIORITE_LABELS[p]}</option>
              ))}
            </select>
          </Field>
          <Field label="Statut" htmlFor="fiche-statut">
            <select id="fiche-statut" value={form.statut} onChange={(e) => setForm((f) => ({ ...f, statut: e.target.value as FicheStatut }))} className={inputClass}>
              {statutOptions.map((s) => (
                <option key={s} value={s}>{FICHE_STATUS_LABELS[s]}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Description" htmlFor="fiche-desc">
          <textarea
            id="fiche-desc"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
            placeholder="Objet, contenu et observations de la fiche"
            className={textareaClass}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel={initial ? "Enregistrer" : "Ajouter la fiche"} />
      </form>
    </Modal>
  );
}

export default function FichesPanel({ fiches, infrastructures, onSave, onSubmitFiche, onDelete, nextReference }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FicheTechnique | null>(null);
  const [search, setSearch] = useState("");
  const [domain, setDomain] = useState<"all" | DomainId>("all");

  const infraById = useMemo(() => new Map(infrastructures.map((i) => [i.id, i])), [infrastructures]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return fiches.filter((fiche) => {
      const matchDomain = domain === "all" || fiche.domain === domain;
      const matchTerm =
        !term || fiche.title.toLowerCase().includes(term) || fiche.reference.toLowerCase().includes(term);
      return matchDomain && matchTerm;
    });
  }, [fiches, search, domain]);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Fiches techniques</h2>
          <p className="mt-0.5 text-xs text-slate-500">Monter les fiches puis les soumettre à la SLC pour instruction.</p>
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
        <LocalModeNotice />

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une fiche…" className={`${inputClass} pl-9`} />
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
                {["Référence", "Fiche", "Domaine", "Priorité", "Technicien", "Infrastructure", "Date", "Statut", "Actions"].map((h, i) => (
                  <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 8 ? "text-right" : "text-left"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <EmptyState icon={FilePlus2} message="Aucune fiche technique enregistrée." colSpan={9} />
              ) : (
                filtered.map((fiche) => {
                  const d = getDomain(fiche.domain);
                  const infra = fiche.infrastructureId ? infraById.get(fiche.infrastructureId) : undefined;
                  const canSubmit = fiche.statut === "brouillon" || fiche.statut === "rejetee";
                  return (
                    <tr key={fiche.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{fiche.reference}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{fiche.title}</p>
                        {fiche.type ? <p className="mt-0.5 text-xs text-slate-500">{fiche.type}</p> : null}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                          {d.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={prioriteClasses[fiche.priorite]}>{PRIORITE_LABELS[fiche.priorite]}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{fiche.technicien || <span className="text-slate-400">{d.technicien}</span>}</td>
                      <td className="px-4 py-3 text-slate-600">{infra ? infra.name : "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(fiche.date)}</td>
                      <td className="px-4 py-3">
                        <Badge className={ficheStatusClasses[fiche.statut]}>{FICHE_STATUS_LABELS[fiche.statut]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <IconButton onClick={() => onSubmitFiche(fiche)} title="Soumettre à la SLC" icon={Send} tone="emerald" disabled={!canSubmit} />
                          <IconButton onClick={() => { setEditing(fiche); setModalOpen(true); }} title="Modifier" icon={Pencil} />
                          <IconButton onClick={() => onDelete(fiche.id)} title="Supprimer" icon={Trash2} tone="red" />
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
        <FicheModal
          key={editing?.id ?? "new-fiche"}
          initial={editing}
          nextReference={nextReference}
          infrastructures={infrastructures}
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
